# PowerShell 7, JDK 17, Android SDK 36
param([string]$Sdk = "$env:TEMP\huajian-sdk")
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
$project = Split-Path $PSScriptRoot
$tools = "$Sdk\build\android-16"
$platform = "$Sdk\api\android-36\android.jar"
$work = Join-Path $Sdk ("apk-" + [Guid]::NewGuid().ToString('N'))
$sign = "$env:LOCALAPPDATA\HuajianXiaozhu\signing"
$key = "$sign\garden.p12"
$output = "$project\花笺小筑.apk"
New-Item -ItemType Directory -Path $work, $sign -Force | Out-Null
Push-Location -LiteralPath $work
try {
    New-Item -ItemType Directory -Path www, classes, dex | Out-Null
    Copy-Item -LiteralPath "$PSScriptRoot\AndroidManifest.xml", "$PSScriptRoot\GardenActivity.java", "$PSScriptRoot\GameUpdates.java" -Destination .
    Copy-Item -LiteralPath "$PSScriptRoot\res" -Recurse -Destination .
    New-Item -ItemType Directory -Path res\drawable-nodpi | Out-Null
    Copy-Item -LiteralPath "$project\assets\kitty.webp" -Destination res\drawable-nodpi
    Copy-Item -LiteralPath "$project\index.html", "$project\game.css", "$project\game.js" -Destination www

    & "$tools\aapt2.exe" compile --dir res -o res.zip
    & "$tools\aapt2.exe" link -I $platform --manifest AndroidManifest.xml -A www -o base.apk res.zip
    javac -encoding UTF-8 -source 8 -target 8 -bootclasspath "$platform;$tools\core-lambda-stubs.jar" -d classes GardenActivity.java GameUpdates.java
    $classes = Get-ChildItem -Path classes -Filter *.class -Recurse | ForEach-Object { Resolve-Path -LiteralPath $_.FullName -Relative }
    java -cp "$tools\lib\d8.jar" com.android.tools.r8.D8 --release --min-api 26 --lib $platform --output dex @classes
    $stream = [IO.MemoryStream]::new()
    $stream.Write([IO.File]::ReadAllBytes("$work\base.apk"))
    $apk = [IO.Compression.ZipArchive]::new($stream, 'Update')
    try {
        [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($apk, "$work\dex\classes.dex", 'classes.dex', 'NoCompression') | Out-Null
        # Windows 版 aapt2 给子目录写入反斜杠。显式使用 Android 资源路径。
        foreach ($image in Get-ChildItem -LiteralPath "$project\assets" -Filter *.webp -File) {
            [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($apk, $image.FullName, "assets/assets/$($image.Name)", 'NoCompression') | Out-Null
        }
    } finally { $apk.Dispose() }
    [IO.File]::WriteAllBytes("$work\with-code.apk", $stream.ToArray())
    & "$tools\zipalign.exe" -p 4 with-code.apk aligned.apk

    # 签名密钥留在本机用户目录，口令由 Windows 当前用户加密保存。
    if (!(Test-Path "$sign\pass.dpapi") -and !(Test-Path $key)) {
        $password = [Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
        ConvertTo-SecureString $password -AsPlainText -Force | ConvertFrom-SecureString | Set-Content "$sign\pass.dpapi"
    }
    $env:GARDEN_STORE_PASS = Get-Content "$sign\pass.dpapi" | ConvertTo-SecureString | ConvertFrom-SecureString -AsPlainText
    if (!(Test-Path $key)) {
        keytool -genkeypair -keystore $key -storetype PKCS12 -storepass:env GARDEN_STORE_PASS -alias garden -keyalg RSA -keysize 3072 -validity 12000 -dname 'CN=Huajian Garden'
    }
    java -jar "$tools\lib\apksigner.jar" sign --ks $key --ks-pass env:GARDEN_STORE_PASS --v4-signing-enabled false --out signed.apk aligned.apk
    java -jar "$tools\lib\apksigner.jar" verify --verbose signed.apk
    & "$tools\zipalign.exe" -c 4 signed.apk
    Copy-Item -LiteralPath signed.apk -Destination $output
    Get-Item -LiteralPath $output | Format-Table FullName,Length
} finally {
    $env:GARDEN_STORE_PASS = $null
    Pop-Location
}
