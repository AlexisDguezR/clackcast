!macro NSIS_HOOK_POSTINSTALL
  ; Install the x64 Visual C++ 2015-2022 runtime only if missing (needed by SDL3).
  ReadRegDWORD $0 HKLM "SOFTWARE\Microsoft\VisualStudio\14.0\VC\Runtimes\x64" "Installed"
  ${If} $0 != 1
    DetailPrint "Installing Microsoft Visual C++ Runtime..."
    nsExec::ExecToLog 'powershell -NoProfile -ExecutionPolicy Bypass -Command "[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12; Invoke-WebRequest -Uri https://aka.ms/vs/17/release/vc_redist.x64.exe -OutFile \"$TEMP\vc_redist.x64.exe\""'
    ${If} ${FileExists} "$TEMP\vc_redist.x64.exe"
      ExecWait '"$TEMP\vc_redist.x64.exe" /install /passive /norestart'
      Delete "$TEMP\vc_redist.x64.exe"
    ${EndIf}
  ${EndIf}
!macroend
