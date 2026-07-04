; NSIS Installer Extension for Vision Engine
; Allows user to choose D: drive or custom install path

!macro customWelcomePage
  ; Skip welcome page, go straight to install directory
!macroend

!macro customInstallDirectoryPage
  ; Default to user's home drive if C: is full
  ${If} $INSTDIR == ""
    StrCpy $INSTDIR "$PROFILE\Vision Engine"
  ${EndIf}
!macroend

!macro customInstall
  ; Create data directory for user files
  CreateDirectory "$INSTDIR\data"
  CreateDirectory "$INSTDIR\logs"

  ; Write version file
  FileOpen $0 "$INSTDIR\version.txt" w
  FileWrite $0 "1.0.0"
  FileClose $0
!macroend

!macro customUnInstall
  ; Ask before removing user data
  MessageBox MB_YESNO "是否同时删除用户数据（工作流、配置等）?" /SD IDNO IDNO skipDataRemoval
    RMDir /r "$INSTDIR\data"
  skipDataRemoval:
!macroend
