local config = require 'config.shared' ---@type KillClipsConfig

local playerState = LocalPlayer.state

local watchSettle = false
local watchHub = false
local watching = false

local gameRunning = false
local matchRunning = false
---@type integer?
local endedAt = nil

---@type integer?
local settledSince = nil
---@type boolean?
local settled = nil

---@type integer?
local lastCombat = nil
local lastHealth = 0
local lastArmour = 0
---@type string?
local sentKind = nil
---@type boolean?
local sentIdle = nil
local firstMoment = false

---@param now integer
local function watchSettled(now)
    if GetNumberOfStreamingRequests() == 0 and HasCollisionLoadedAroundEntity(cache.ped) then
        settledSince = settledSince or now
    else
        settledSince = nil
    end

    local value = settledSince ~= nil and now - settledSince >= config.settleHoldMs
    if value ~= settled then
        settled = value
        SendNUIMessage({ t = 'settled', v = value })
    end
end

---@param now integer
local function watchWhere(now)
    local ped = cache.ped
    local health, armour = GetEntityHealth(ped), GetPedArmour(ped)
    if IsPedShooting(ped) or health < lastHealth or armour < lastArmour then
        lastCombat = now
    end

    lastHealth, lastArmour = health, armour

    if matchRunning then
        return
    end

    local idle = not lastCombat or now - lastCombat >= config.hubQuietMs
    local kind = 'other'
    if not gameRunning and playerState.activity == nil then
        kind = endedAt and now - endedAt < config.continueMs and 'continue' or 'hub'
    end

    if kind ~= sentKind or idle ~= sentIdle then
        sentKind, sentIdle = kind, idle
        SendNUIMessage({ t = 'where', kind = kind, idle = idle })
    end

    if not firstMoment and kind == 'hub' and idle and settled then
        firstMoment = true
        OpenFirstCalls()
    end
end

local function runWatch()
    while watchSettle or watchHub do
        local now = GetGameTimer()

        if watchSettle then
            watchSettled(now)
        end

        if watchHub then
            watchWhere(now)
        end

        Wait(0)
    end

    watching = false
end

---@param settle boolean
---@param hub boolean
function SetClipWatch(settle, hub)
    if hub and not watchHub then
        lastCombat, lastHealth, lastArmour = nil, 0, 0
        sentKind, sentIdle = nil, nil
    end

    if not settle then
        settledSince, settled = nil, nil
    end

    watchSettle, watchHub = settle, hub
    SetHubSampling(settle and not gameRunning)

    if (settle or hub) and not watching then
        watching = true
        CreateThread(runWatch)
    end
end

---@param running boolean a hopouts game seen at INIT is running
---@param match boolean that game was sent to the page in `match`
function SetWhereGame(running, match)
    if gameRunning and not running then
        endedAt = GetGameTimer()
        lastCombat = nil
    end

    if matchRunning and not match then
        sentKind, sentIdle = nil, nil
    end

    gameRunning, matchRunning = running, match
    SetHubSampling(watchSettle and not running)
end
