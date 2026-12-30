local config = require 'config.shared' ---@type KillClipsConfig

local KVP_LIVE <const> = 'nyrai:killClipsLive'
local BIN_SCALE <const> = 64 / math.log(100)
local MS_120 <const> = 1000 / 120
local MS_160 <const> = 1000 / 160
local MS_187 <const> = 1000 / 187
local AB <const> = config.tierRules.ab
local AB_VIS_MS <const> = 1000 / AB.visFps
local AB_SLOW_MS <const> = 1000 / AB.slowFps
local AB_SLOTS <const> = math.ceil(AB.discardMs / AB.slotMs)

local playerState = LocalPlayer.state

---@type string?
local prevUnclean = GetResourceKvpString(KVP_LIVE)

---@type 'alive'|'dead'|'board'|nil
local matchKind = nil
local hubSampling = false
local sampling = false

---@type KillClipsHealth?
local pending = nil

---@type table?
local prepInfo = nil

---@type KillClipsAbRun?
local abRun = nil
local abPair = 0
local abSlowMs = AB_SLOW_MS

---@return integer[]
local function newBins()
    local bins = {}
    for i = 1, 64 do
        bins[i] = 0
    end

    return bins
end

---@type KillClipsHealthHist
local hist
---@type KillClipsHealthBands
local bands
---@type KillClipsHealthOver
local over

local function resetCounts()
    hist = { alive = newBins(), dead = newBins(), board = newBins(), hubDrain = newBins() }
    bands = { lt120 = 0, lt160 = 0, lt187 = 0, ge187 = 0 }
    over = { ms20 = 0, ms34 = 0, ms50 = 0 }
end

resetCounts()

---@param i integer
---@param on boolean
---@return KillClipsAbBlock
local function abBlock(i, on)
    local en, es = {}, {}
    for k = 1, AB_SLOTS do
        en[k], es[k] = 0, 0
    end

    return { p = abPair, i = i, on = on, n = 0, ms = 0, pin = 0, slow = 0, en = en, es = es, bad = false }
end

---@param run KillClipsAbRun
---@param ms number
local function abFrame(run, ms)
    local b = run.b
    local now = GetGameTimer()
    local el = now - run.at

    if matchKind ~= 'alive' or IsPauseMenuActive() or IsNuiFocused() then
        b.bad = true
    end

    if el < AB.discardMs then
        local slot = el // AB.slotMs + 1
        b.en[slot] += 1
        b.es[slot] += math.max(ms, AB_VIS_MS)
    else
        b.n += 1
        b.ms += math.max(ms, AB_VIS_MS)

        if ms >= AB.pinLoMs and ms <= AB.pinHiMs then
            b.pin += 1
        end

        if ms > abSlowMs then
            b.slow += 1
        end
    end

    if el < AB.blockMs then
        return
    end

    if not b.on and b.n > 0 then
        abSlowMs = math.max(AB.slowRatio * b.ms / b.n, AB_SLOW_MS)
    end

    local i = 1 - b.i
    if i == 0 then
        abPair += 1
        run.first = math.random() < 0.5
    end

    local on = (i == 0) == run.first
    run.at = now
    run.b = abBlock(i, on)
    SendNUIMessage({ t = 'ab', gen = run.gen, hold = not on, b = b })
end

---@param kind 'alive'|'dead'|'board'|'hubDrain'
local function sampleFrame(kind)
    local ms = GetFrameTime() * 1000
    local bin = ms > 2 and math.floor(math.log(ms / 2) * BIN_SCALE) + 1 or 1
    local bins = hist[kind]
    bins[bin < 64 and bin or 64] += 1

    if ms > MS_120 then
        bands.lt120 += 1
    elseif ms > MS_160 then
        bands.lt160 += 1
    elseif ms > MS_187 then
        bands.lt187 += 1
    else
        bands.ge187 += 1
    end

    if ms > 20 then
        over.ms20 += 1

        if ms > 34 then
            over.ms34 += 1

            if ms > 50 then
                over.ms50 += 1
            end
        end
    end

    if abRun then
        abFrame(abRun, ms)
    end
end

local function runSampler()
    while matchKind or hubSampling do
        sampleFrame(matchKind or 'hubDrain')
        Wait(0)
    end

    sampling = false
end

local function ensureSampler()
    if not sampling and (matchKind or hubSampling) then
        sampling = true
        CreateThread(runSampler)
    end
end

---@param gameId integer
---@param armName KillClipsArm|'telemetry'
function StartMatchHealth(gameId, armName)
    SetResourceKvp(KVP_LIVE, ('%d:%s'):format(gameId, armName))
    matchKind = 'board'
    ensureSampler()
end

---@param kind 'alive'|'dead'|'board'
function SetMatchFrameKind(kind)
    matchKind = kind
end

---@param on boolean
function SetHubSampling(on)
    hubSampling = on
    ensureSampler()
end

---@param run boolean
---@param gen integer
function SetAbRun(run, gen)
    if abRun and not run then
        abRun.b.cut = true
        SendNUIMessage({ t = 'ab', gen = gen, hold = false, b = abRun.b })
    end

    abRun = nil
    if not run then
        return
    end

    abPair += 1
    local first = math.random() < 0.5
    abRun = { gen = gen, at = GetGameTimer(), first = first, b = abBlock(0, first) }
    SendNUIMessage({ t = 'ab', gen = gen, hold = not first })
end

---@param info table? the prepare part of every line, from the page's prepared
function SetPrepInfo(info)
    prepInfo = info
end

---@param fields table the match fields of the line, from client/main.lua
---@param waitPage boolean
function SendMatchHealth(fields, waitPage)
    matchKind = nil
    DeleteResourceKvp(KVP_LIVE)

    fields.loadWaitMs = playerState.killclipsWaitMs
    fields.prevUnclean = prevUnclean
    fields.pageMissing = false
    fields.hist, fields.bands, fields.over = hist, bands, over
    prevUnclean = nil
    resetCounts()

    if prepInfo then
        for key, value in pairs(prepInfo) do
            if fields[key] == nil then
                fields[key] = value
            end
        end
    end

    local line = fields --[[@as KillClipsHealth]]
    if not waitPage then
        if GetConvarInt('killclips_debug', 0) == 1 then
            print(line)
        end
        return
    end

    pending = line

    SetTimeout(config.healthWaitMs, function()
        if pending ~= line then
            return
        end

        pending = nil
        line.pageMissing = true
        if GetConvarInt('killclips_debug', 0) == 1 then
            print(line)
        end
    end)
end

---@param data table the page part of the line
function MergePageHealth(data)
    local line = pending
    if not line or math.tointeger(data.gameId) ~= line.gameId then
        return
    end

    pending = nil

    for key, value in pairs(data) do
        if line[key] == nil then
            line[key] = value
        end
    end

    if GetConvarInt('killclips_debug', 0) == 1 then
        print(line)
    end
end
