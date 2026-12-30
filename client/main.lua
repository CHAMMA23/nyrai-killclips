local config = require 'config.shared' ---@type KillClipsConfig
local arm = require 'modules.arm' ---@type KillClipsArmModule

local KVP_TIER <const> = 'nyrai:killClipsRung'
local KVP_UPLINK <const> = 'nyrai:killClipsUplink'
local LOST_GAP_MS <const> = 1500
local UPLOADED_GAP_MS <const> = 600

local playerState = LocalPlayer.state

local startMode = GetConvar('killclips_mode', 'off') --[[@as KillClipsMode]]

---@type string?
local sessionWhy = nil
if playerState.isLoaded then
    sessionWhy = 'restart'
elseif startMode ~= 'shadow' and startMode ~= 'on' then
    sessionWhy = 'mode'
elseif GetConvarInt('killclips_sample', 100) <= 0 then
    sessionWhy = 'sample'
end

local prepareDue = sessionWhy == nil
local prepareSent = false
local prepared = false
local deadlineSent = false
local readyLate = false

---@type KillClipsTierName?
local sessionTier = nil
local bound = false

---@type integer?
local currentGameId = nil
---@type KillClipsArm|'telemetry'|nil
local currentArm = nil
---@type KillClipsMode
local currentMode = 'off'
local currentModeType = ''
local matchSent = false
local reported = false
local recordingOk = false
---@type string?
local matchWhy = nil
local pins = 0
local pinFallbacks = 0
---@type table<integer, true>
local matchGames = {}
local phaseLive = false
local live = false
local fpsRunning = false

local firstCallsOpen = false
local lostSending = false
local uploadedAt = 0

---@type { gameId: integer, seqs: integer[] }[]
local lostQueue = {}

---@param modeType string
---@return boolean
local function modeListed(modeType)
    local modes = ',' .. GetConvar('killclips_modes', config.modes):gsub('%s', '') .. ','
    return modes:find(',' .. modeType .. ',', 1, true) ~= nil
end

local function sendDeadline()
    if deadlineSent then
        return
    end

    deadlineSent = true
    playerState.killclipsReady = true

    if not prepared then
        sessionWhy = 'late'
    end

    SendNUIMessage({ t = 'deadline' })
end

local function reportFps()
    while live do
        local frames, at = GetFrameCount(), GetGameTimer()
        Wait(1000)

        if live then
            SendNUIMessage({
                t = 'fps',
                v = math.floor((GetFrameCount() - frames) * 1000 / (GetGameTimer() - at) + 0.5),
            })
        end

        Wait(config.fpsReportMs - 1000)
    end

    fpsRunning = false
end

local function updateLive()
    live = recordingOk and phaseLive

    if live and not fpsRunning then
        fpsRunning = true
        CreateThread(reportFps)
    end
end

local function sendLost()
    while lostQueue[1] do
        local entry = lostQueue[1]
        local seqs = entry.seqs

        if #seqs > config.lostBatchMax then
            entry.seqs = table.move(seqs, config.lostBatchMax + 1, #seqs, 1, {})
            seqs = table.move(seqs, 1, config.lostBatchMax, 1, {})
        else
            table.remove(lostQueue, 1)
        end

        TriggerServerEvent('killclips:server:lost', entry.gameId, seqs)
        Wait(LOST_GAP_MS)
    end

    lostSending = false
end

local function flushLost()
    if lostSending or not firstCallsOpen or not lostQueue[1] then
        return
    end

    lostSending = true
    CreateThread(sendLost)
end

---@param gameId integer?
---@param seqs integer[]
local function queueLost(gameId, seqs)
    local entry = lostQueue[#lostQueue]
    if not entry or entry.gameId ~= gameId then
        entry = { gameId = gameId, seqs = {} }
        lostQueue[#lostQueue + 1] = entry
    end

    local list = entry.seqs
    for i = 1, #seqs do
        list[#list + 1] = seqs[i]
    end

    flushLost()
end

function OpenFirstCalls()
    SetTimeout(math.random(0, config.firstCallJitterMs), function()
        firstCallsOpen = true
        flushLost()
    end)
end

---@param gameId integer
---@param info KillClipsPhaseInfo
local function startMatch(gameId, info)
    currentGameId = gameId
    currentArm = nil
    matchSent, reported, recordingOk, matchWhy = false, false, false, nil
    pins, pinFallbacks = 0, 0
    SetWhereGame(true, false)

    local mode = GetConvar('killclips_mode', 'off') --[[@as KillClipsMode]]
    if not info.participant or mode == 'off' or info.isCustom or not modeListed(info.modeType) then
        return
    end

    local armed = arm.arm(
        playerState.userId,
        gameId,
        GetConvarInt('killclips_sample', 100),
        GetConvarInt('killclips_holdout', 0)
    )
    if not armed then
        return
    end

    currentArm = mode == 'telemetry' and 'telemetry' or armed
    currentMode = mode
    currentModeType = info.modeType
    StartMatchHealth(gameId, currentArm)

    if currentArm ~= 'record' then
        return
    end

    if not sessionTier then
        matchWhy = sessionWhy

        return
    end

    matchSent = true
    matchGames[gameId] = true
    SetTimeout(config.clipCapHours * 3600000, function()
        matchGames[gameId] = nil
    end)

    if not firstCallsOpen then
        firstCallsOpen = true
        flushLost()
    end

    SetWhereGame(true, true)

    local width, height = GetActiveScreenResolution()
    SendNUIMessage({
        t = 'match',
        gameId = gameId,
        modeType = info.modeType,
        screen = { w = width, h = height },
        aspect = GetAspectRatio(false),
        abMode = GetConvarInt('killclips_ab', 1),
    })
end

---@param gameId integer
---@param state string
---@param endsAt integer
---@param info KillClipsPhaseInfo
AddEventHandler('killclips:client:phase', function(gameId, state, endsAt, info)
    if gameId < 1 then
        return
    end

    if gameId ~= currentGameId then
        if state ~= 'INIT' then
            return
        end

        startMatch(gameId, info)
    end

    local inRound = state == 'ACTIVE' or state == 'STARTING' and not info.timeout
    phaseLive = inRound and info.alive and not info.frozen

    if currentArm then
        SetMatchFrameKind(phaseLive and 'alive' or inRound and 'dead' or 'board')
    end

    if matchSent then
        SendNUIMessage({
            t = 'phase',
            gameId = gameId,
            state = state,
            endsInMs = endsAt ~= 0 and math.max(endsAt - GetNetworkTime(), 1) or 0,
            alive = info.alive,
            frozen = info.frozen,
            timeout = info.timeout,
            round = info.round,
            isFinal = info.isFinal,
        })
    end

    updateLive()
end)

---@param gameId integer
AddEventHandler('killclips:client:matchEnded', function(gameId)
    if gameId ~= currentGameId then
        return
    end

    if matchSent then
        SendNUIMessage({ t = 'matchEnded', gameId = gameId })
    end

    if currentArm then
        SendMatchHealth({
            gameId = gameId,
            mode = currentMode,
            modeType = currentModeType,
            arm = currentArm,
            tier = sessionTier,
            why = matchWhy or sessionWhy or (matchSent and not reported and 'unreported' or nil),
            bound = bound,
            pins = pins,
            pinFallbacks = pinFallbacks,
            readyLate = readyLate,
        }, matchSent)
    end

    currentGameId, currentArm = nil, nil
    matchSent, recordingOk, phaseLive = false, false, false
    SetWhereGame(false, false)
    updateLive()
end)

---@param gameId integer
---@param seq integer
---@param shotTime integer
---@param round integer
---@param ttlSec integer
---@param shadow boolean
RegisterNetEvent('killclips:client:pin', function(gameId, seq, shotTime, round, ttlSec, shadow)
    if not matchGames[gameId] then
        return
    end

    local current = gameId == currentGameId
    local ageMs = shotTime ~= 0 and GetNetworkTime() - shotTime or -1
    if current then
        pins += 1
    end

    if ageMs < 0 or ageMs > config.pinAgeMaxMs then
        ageMs = config.pinAgeFallbackMs

        if current then
            pinFallbacks += 1
        end
    end

    if not sessionTier then
        queueLost(gameId, { seq })
        return
    end

    SendNUIMessage({
        t = 'pin',
        gameId = gameId,
        seq = seq,
        ageMs = ageMs,
        round = round,
        ttlSec = ttlSec,
        shadow = shadow,
    })
    TriggerEvent('killclips:client:hudMark', gameId, seq, ageMs, config.preMs, config.postMs)
end)

---@param gameId integer
---@param seq integer
---@param token string
---@param ttlSec integer
RegisterNetEvent('killclips:client:token', function(gameId, seq, token, ttlSec)
    if not matchGames[gameId] or not sessionTier then
        return
    end

    SendNUIMessage({ t = 'token', gameId = gameId, seq = seq, token = token, ttlSec = ttlSec })
end)

---@param gameId integer
---@param seqs integer[]
RegisterNetEvent('killclips:client:void', function(gameId, seqs)
    SendNUIMessage({ t = 'void', gameId = gameId, seqs = seqs })
end)

RegisterNUICallback('hudPull', function(_, cb)
    cb(1)

    TriggerEvent('killclips:client:hudPull')
end)

---@param items KillClipsHudItem[]
AddEventHandler('killclips:client:hud', function(items)
    SendNUIMessage({ t = 'hud', items = items })
end)

RegisterNUICallback('ready', function(_, cb)
    cb(1)

    if prepared then
        sessionTier = nil
        sessionWhy = 'reload'
        return
    end

    if not prepareDue or prepareSent then
        return
    end

    prepareSent = true
    readyLate = deadlineSent

    local lane = false
    local width, height = GetActiveScreenResolution()
    SendNUIMessage({
        t = 'prepare',
        cfg = config,
        screen = { w = width, h = height },
        aspect = GetAspectRatio(false),
        tierState = GetResourceKvpString(KVP_TIER),
        abMode = GetConvarInt('killclips_ab', 1),
        late = readyLate,
        lane = lane,
        uplink = lane and GetResourceKvpString(KVP_UPLINK) or nil,
        encode = GetConvarBool('killclips_encode_worker', true),
    })
end)

RegisterNUICallback('prepared', function(data, cb)
    cb(1)

    prepared = true
    sessionTier = data.tier
    sessionWhy = data.why
    playerState.killclipsReady = true
    SetPrepInfo(data.info)
end)

RegisterNUICallback('recording', function(data, cb)
    cb(1)

    if reported or not matchSent or math.tointeger(data.gameId) ~= currentGameId then
        return
    end

    reported = true
    recordingOk = data.ok == true
    matchWhy = data.why

    if recordingOk then
        bound = true
    end

    updateLive()
end)

RegisterNUICallback('watch', function(data, cb)
    cb(1)

    SetClipWatch(data.settle == true, data.hub == true)
end)

RegisterNUICallback('sign', function(data, cb)
    if not firstCallsOpen then
        cb(nil)
        return
    end

    cb(
        lib.callback.await(
            'killclips:server:sign',
            false,
            math.tointeger(data.gameId),
            math.tointeger(data.seq),
            math.tointeger(data.bytes)
        )
    )
end)

RegisterNUICallback('uploaded', function(data, cb)
    cb(1)

    local now = GetGameTimer()
    local at = math.max(now, uploadedAt + UPLOADED_GAP_MS)
    uploadedAt = at

    if at > now then
        Wait(at - now)
    end

    TriggerServerEvent(
        'killclips:server:uploaded',
        math.tointeger(data.gameId),
        math.tointeger(data.seq),
        math.floor(data.offsetMs + 0.5)
    )
end)

RegisterNUICallback('lost', function(data, cb)
    cb(1)

    local seqs = {}
    for i = 1, #data.seqs do
        seqs[#seqs + 1] = math.tointeger(data.seqs[i])
    end

    queueLost(math.tointeger(data.gameId), seqs)
end)

RegisterNUICallback('ab', function(data, cb)
    cb(1)

    SetAbRun(data.run == true, data.gen)
end)

RegisterNUICallback('health', function(data, cb)
    cb(1)

    MergePageHealth(data)
end)

RegisterNUICallback('kvp', function(data, cb)
    cb(1)

    if type(data.tierState) == 'string' then
        SetResourceKvp(KVP_TIER, data.tierState)
    end

    if type(data.uplink) == 'string' then
        SetResourceKvp(KVP_UPLINK, data.uplink)
    end
end)

if prepareDue then
    AddEventHandler('core:onPlayerLoaded', sendDeadline)

    CreateThread(function()
        while not deadlineSent do
            Wait(100)

            if not GetIsLoadingScreenActive() and (IsScreenFadingIn() or IsScreenFadedIn()) then
                sendDeadline()
            end
        end
    end)
else
    playerState.killclipsReady = true
end
