# 快晴 MV 项目约定

## 成片交付

每次成片渲染成功、最终视频写入磁盘后，立即打开 Windows 11 文件资源管理器，选中刚导出的视频文件。在交付回复中附上该文件的可点击绝对路径。

使用本次渲染实际写入的路径，包括通过 `--out` 指定的路径。将它赋给 PowerShell 变量 `$renderedVideo` 后执行以下命令，文件名含空格、逗号或日文时也适用。

```powershell
$videoFile = Get-Item -LiteralPath $renderedVideo -ErrorAction Stop
Start-Process -FilePath 'explorer.exe' -ArgumentList ('/select,"{0}"' -f $videoFile.FullName) -WindowStyle Normal
```

成片和样片默认放在 `output/<主版本>/<子版本>/`，例如 `output/V3/V3.1/`。`video/` 只存放从 B 站下载的原始 MV。
