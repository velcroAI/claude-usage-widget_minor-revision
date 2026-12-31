; "Start with Windows" writes a Run entry that the default uninstaller leaves
; behind. Remove it on a real uninstall (not during an update), and only if it
; points at this installation, so a portable copy's entry is left alone.
!macro customUnInstall
  ${ifNot} ${isUpdated}
    ReadRegStr $R0 HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "electron.app.${PRODUCT_NAME}"
    ${if} $R0 == '"$INSTDIR\${APP_EXECUTABLE_FILENAME}"'
    ${orIf} $R0 == "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
      DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "electron.app.${PRODUCT_NAME}"
      DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run" "electron.app.${PRODUCT_NAME}"
    ${endIf}
  ${endIf}
!macroend
