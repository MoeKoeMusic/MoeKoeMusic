/** @type {import('electron-builder').Configuration} */
export default {
    publish: {
        provider: 'github',
        owner: 'MoeKoeMusic',
        repo: 'MoeKoeMusic'
    },
    compression: 'normal',
        files: [
            'dist/**/*',
            'electron/**/*',
            'package.json'
        ],
        extraResources: [
            {
                from: 'build/icons/',
                to: 'icons/',
                filter: ['**/*']
            }
        ],
        extraFiles: [
            {
                from: 'public/assets',
                to: 'assets'
            }
        ]
    ,
    appId: 'cn.MoeKoe.Music',
    productName: 'MoeKoe Music',
    copyright: '© 2024 MoeKoe',
    directories: {
        output: 'dist_electron'
    },
    icon: 'build/icons/icon',
    protocols: [
        {
            name: 'MoeKoe Music Protocol',
            schemes: ['moekoe']
        }
    ],

    // #region win/nsis
    win: {
        icon: 'build/icons/icon.ico',
        target: [
            {
                target: 'nsis',
                arch: ['x64', 'ia32']
            }
        ],
        artifactName: 'MoeKoe_Music_Setup_v${version}-${arch}.${ext}',
        verifyUpdateCodeSignature: false
    },
    nsis: {
        oneClick: false,
        allowToChangeInstallationDirectory: true,
        perMachine: true,
        installerIcon: 'build/icons/icon.ico',
        uninstallerIcon: 'build/icons/icon.ico',
        installerHeaderIcon: 'build/icons/icon.ico',
        installerSidebar: 'build/installerSidebar.bmp',
        uninstallerSidebar: 'build/uninstallerSidebar.bmp',
        createDesktopShortcut: false,
        createStartMenuShortcut: true,
        shortcutName: 'MoeKoe Music',
        include: 'build/installer.nsh',
        license: 'build/license.txt',
        language: '2052',
        warningsAsErrors: true
    },
    // #endregion

    // #region mac/dmg
    mac: {
        icon: 'build/icons/icon.icns',
        target: [
            {
                arch: ['arm64', 'x64'],
                target: 'dmg'
            },
            {
                arch: ['arm64', 'x64'],
                target: 'zip'
            }
        ],
        artifactName: 'MoeKoe_Music_v${version}-${arch}.${ext}',
        identity: null,
        x64ArchFiles: '*'
    },
    dmg: {
        sign: false
    },
    // #endregion

    // #region linux
    linux: {
        icon: 'build/icons/linux',
        target: ['AppImage', 'deb', 'rpm'],
        category: 'Utility',
        artifactName: 'MoeKoe_Music_v${version}-${arch}.${ext}'
    }
    // #endregion
}
