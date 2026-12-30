-- NYRA-I kill clips server.
-- Kills in configured modes are "pinned" to the killer, who records the clip locally and
-- uploads it to object storage through a short-lived signed URL.
--
-- Signing needs your own signing service (it holds the storage credentials):
--   set killclips_signerUrl "https://your-signer.example/sign"
--   set killclips_signerSecret "long-random-secret"
-- The signer receives POST { key, bytes, contentType } with "Authorization: Bearer <secret>"
-- and must answer { url, contentType?, disposition?, token?, tokenTtlSec? }.
-- Without a signer the feature stays off: no pins are sent and nothing is uploaded.
local core = exports.core
local Guard = require '@core.modules.guard'
local config = require 'config.shared'

local SIGNER_URL = GetConvar('killclips_signerUrl', '')
local SIGNER_SECRET = GetConvar('killclips_signerSecret', '')
local ENABLED = SIGNER_URL ~= '' and SIGNER_SECRET ~= ''
local BASE_URL = (config.clipsBaseUrl or ''):gsub('/+$', '')

local modes = {}
for mode in (config.modes or ''):gmatch('[^,%s]+') do modes[mode] = true end

local games = {} -- [gameId] = { nextSeq, pins = { [seq] = { rowId, killer, identifier, signs, key } } }

if not ENABLED then
    print('^3[killclips] killclips_signerUrl/killclips_signerSecret are not set; kill clips are disabled.^7')
end

local function gameOf(gameId)
    games[gameId] = games[gameId] or { nextSeq = 0, pins = {} }
    return games[gameId]
end

local function pinOf(src, gameId, seq)
    local game = games[tonumber(gameId) or -1]
    local pin = game and game.pins[tonumber(seq) or -1]
    if not pin or pin.killer ~= src then return nil end
    return pin
end

---------------------------------------------------------------------------
-- Pins
---------------------------------------------------------------------------

AddEventHandler('core:server:playerKilled', function(victim, killer)
    if not ENABLED or not killer or killer == victim or GetPlayerPing(killer) <= 0 then return end
    if GetResourceState('ranked') ~= 'started' then return end
    local ok, gameId, round, mode = pcall(function() return exports.ranked:GetMatchOfPlayer(killer) end)
    if not ok or not gameId or not modes[mode] then return end
    local attacker, target = core:GetPlayer(killer), core:GetPlayer(victim)
    if not attacker or not target then return end

    local game = gameOf(gameId)
    game.nextSeq = game.nextSeq + 1
    local seq = game.nextSeq
    local key = ('clips/%s/%s/%s.webm'):format(os.date('!%Y%m%d'), gameId, seq)
    local rowId = MySQL.insert.await([[INSERT INTO kill_clips (game_id, seq, identifier, attacker_name, victim_name, round, object_key)
        VALUES (?, ?, ?, ?, ?, ?, ?)]], { gameId, seq, attacker.identifier, attacker.username, target.username, tonumber(round) or 0, key })
    game.pins[seq] = { rowId = rowId, killer = killer, identifier = attacker.identifier, signs = 0, key = key }
    TriggerClientEvent('killclips:client:pin', killer, gameId, seq, core:GetPlayerNetworkTime(killer) or 0, tonumber(round) or 0,
        math.floor((config.clipCapHours or 24) * 3600), false)
end)

---------------------------------------------------------------------------
-- Signing
---------------------------------------------------------------------------

local function requestSignature(key, bytes)
    local p = promise.new()
    PerformHttpRequest(SIGNER_URL, function(status, body)
        if status ~= 200 or not body then return p:resolve(nil) end
        local ok, decoded = pcall(json.decode, body)
        p:resolve(ok and type(decoded) == 'table' and decoded or nil)
    end, 'POST', json.encode({ key = key, bytes = bytes, contentType = 'video/webm' }), {
        ['Content-Type'] = 'application/json',
        ['Authorization'] = 'Bearer ' .. SIGNER_SECRET,
    })
    return Citizen.Await(p)
end

lib.callback.register('killclips:server:sign', function(source, gameId, seq, bytes)
    if not ENABLED then return false end
    if not Guard.rateLimit(source, 'killclipSign', 10, 10000) then return nil end
    local pin = pinOf(source, gameId, seq)
    bytes = tonumber(bytes)
    if not pin then return false end
    if not bytes or bytes < (config.minClipBytes or 0) or bytes > (config.maxClipBytes or 25000000) then return false end
    if pin.signs >= (config.maxSigns or 6) then return false end
    pin.signs = pin.signs + 1
    local signed = requestSignature(pin.key, math.floor(bytes))
    if not signed or type(signed.url) ~= 'string' then return nil end -- the client retries later
    return {
        url = signed.url,
        contentType = signed.contentType or 'video/webm',
        disposition = signed.disposition or 'inline',
        token = signed.token,
        tokenTtlSec = tonumber(signed.tokenTtlSec) or config.signTtlSec or 900,
    }
end)

RegisterNetEvent('killclips:server:uploaded', function(gameId, seq, offsetMs)
    local src = source
    local pin = pinOf(src, gameId, seq)
    if not pin or not pin.rowId then return end
    offsetMs = math.max(0, math.min(math.floor(tonumber(offsetMs) or 0), 60000))
    MySQL.update('UPDATE kill_clips SET status = ?, offset_ms = ? WHERE id = ?', { 'ready', offsetMs, pin.rowId })
    games[tonumber(gameId)].pins[tonumber(seq)] = nil
end)

RegisterNetEvent('killclips:server:lost', function(gameId, seqs)
    local src = source
    if type(seqs) ~= 'table' or #seqs > (config.lostBatchMax or 64) then return end
    for _, seq in ipairs(seqs) do
        local pin = pinOf(src, gameId, seq)
        if pin and pin.rowId then
            MySQL.update('UPDATE kill_clips SET status = ? WHERE id = ?', { 'lost', pin.rowId })
            games[tonumber(gameId)].pins[tonumber(seq)] = nil
        end
    end
end)

---------------------------------------------------------------------------
-- Match history link and playback
---------------------------------------------------------------------------

AddEventHandler('core:server:matchRecorded', function(historyId, match)
    local runtimeId = type(match) == 'table' and tonumber(match.runtimeId)
    if not runtimeId then return end
    MySQL.update('UPDATE kill_clips SET history_id = ? WHERE game_id = ? AND history_id IS NULL AND created_at > (NOW() - INTERVAL 3 HOUR)', { historyId, runtimeId })
    SetTimeout(30 * 60000, function() games[runtimeId] = nil end)
end)

local function clipsFor(historyId)
    local rows = MySQL.query.await('SELECT seq, attacker_name, victim_name, round, status FROM kill_clips WHERE history_id = ? ORDER BY seq', { historyId }) or {}
    local list = {}
    for _, row in ipairs(rows) do
        list[#list + 1] = {
            sequence = row.seq, round = row.round, attackerName = row.attacker_name, victimName = row.victim_name,
            status = row.status == 'ready' and 'ready' or (row.status == 'lost' and 'unavailable' or 'processing'),
        }
    end
    return list
end
exports('GetClipsForMatch', clipsFor)

lib.callback.register('killclips:server:playback', function(source, data)
    if not Guard.rateLimit(source, 'killclipPlayback', 10, 10000) then return false end
    data = type(data) == 'table' and data or {}
    local historyId, seq = tonumber(data.matchId), tonumber(data.sequence)
    if not historyId or not seq or BASE_URL == '' then return false end
    local row = MySQL.single.await('SELECT object_key, offset_ms FROM kill_clips WHERE history_id = ? AND seq = ? AND status = ?', { historyId, seq, 'ready' })
    if not row or not row.object_key then return false end
    return { url = ('%s/%s'):format(BASE_URL, row.object_key), offsetMs = tonumber(row.offset_ms) or 0 }
end)

AddEventHandler('playerDropped', function()
    local src = source
    for _, game in pairs(games) do
        for seq, pin in pairs(game.pins) do
            if pin.killer == src then
                if pin.rowId then MySQL.update('UPDATE kill_clips SET status = ? WHERE id = ? AND status = ?', { 'lost', pin.rowId, 'pinned' }) end
                game.pins[seq] = nil
            end
        end
    end
end)

-- Retention.
SetTimeout(15000, function()
    MySQL.update('DELETE FROM kill_clips WHERE created_at < (NOW() - INTERVAL ? DAY)', { config.killRetentionDays or 30 })
end)
