// Pure helper, no Electron deps so it's unit-testable. Builds the argument for
// app.setLoginItemSettings().
//
// The portable EXE unpacks itself into %TEMP% and runs from there, so
// process.execPath (Electron's default login-item path) points at a temporary
// copy that is deleted when the widget exits. Registering that would leave
// "Start with Windows" pointing at a missing file. electron-builder's portable
// launcher passes the path of the EXE the user actually started in
// PORTABLE_EXECUTABLE_FILE; register that instead.

function loginItemSettings({ openAtLogin, isPackaged, execPath, appDir, env = {} }) {
  const settings = { openAtLogin: !!openAtLogin };
  if (!isPackaged) {
    settings.path = execPath;
    settings.args = [appDir];
  } else if (env.PORTABLE_EXECUTABLE_FILE) {
    settings.path = env.PORTABLE_EXECUTABLE_FILE;
  }
  return settings;
}

module.exports = { loginItemSettings };
