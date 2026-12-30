---@type KillClipsArmModule
local m = {}

---@param userId integer
---@param gameId integer
---@return integer bucket 0-99
local function bucket(userId, gameId)
    local h = (userId * 0x9E3779B1 + gameId * 0x85EBCA77) & 0xFFFFFFFF
    h = ((h ~ (h >> 15)) * 0x2C1B3C6D) & 0xFFFFFFFF
    h = ((h ~ (h >> 12)) * 0x297A2D39) & 0xFFFFFFFF
    return (h ~ (h >> 15)) % 100
end

---@param userId integer
---@param gameId integer
---@param sample integer 0-100
---@param holdout integer 0-100
---@return 'record'|'holdout'|nil
function m.arm(userId, gameId, sample, holdout)
    local b = bucket(userId, gameId)
    if b >= sample then
        return nil
    end

    return b * 100 < sample * holdout and 'holdout' or 'record'
end

return m
