fx_version 'cerulean'
game 'gta5'

name 'killclips'
description 'Kill clips for NYRA-I'
version '2.0.0'

client_script '@core/client/init.lua'
shared_script '@ox_lib/init.lua'

client_scripts {
    'client/main.lua',
    'client/windows.lua',
    'client/telemetry.lua',
}

server_scripts {
    '@oxmysql/lib/MySQL.lua',
    'server/main.lua',
}

ui_page 'web/index.html'

files {
    'config/shared.lua',
    'modules/arm.lua',
    'web/index.html',
    'web/page.js',
    'web/sched.js',
    'web/tier.js',
    'web/capture.worker.js',
    'web/encode.worker.js',
    'web/ring.js',
    'web/drain.js',
    'web/io.worker.js',
    'web/lane.js',
    'web/gpu.js',
    'web/shaders.js',
    'web/webm-muxer.js',
}

dependencies {
    'ox_lib',
    'oxmysql',
    'core',
}

lua54 'yes'
use_experimental_fxv2_oal 'yes'
