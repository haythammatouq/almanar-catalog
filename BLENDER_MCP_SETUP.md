# Blender MCP Setup: مؤسسة المنار الدولية لصناعة الدهانات والمعاجين

Date: 2026-12-15. Project: `D:\Al Manar`. Website development has not started.

## 1. Result

**Claude Code controlled the running Blender through MCP, and images came back.** The test ran in a separate Claude Code process that loaded this project's `.mcp.json`.

**One step is left for you:** the Claude Code session used for setup had not loaded the server. Start a new session in `D:\Al Manar` and approve `blender` when asked (section 4).

## 2. Verified components

| Component | Result |
|---|---|
| uv / uvx | 0.13.15 |
| uvx path | `C:\Users\hayth\AppData\Local\Microsoft\WinGet\Links\uvx.exe` |
| Package | `mcp-for-blender` 2.6.4, the latest on PyPI at setup. Its PyPI homepage redirects to the approved repository, `github.com/ahujasid/mcp-for-blender` |
| Blender | 5.3.1, running |
| Blender add-on | MCP for Blender 2.7, enabled, protocol 20 (matches the server), identical to the copy in the package |
| Add-on server | Listening on `127.0.0.1:9876` only, owned by the Blender process |

## 3. Configuration

`.mcp.json` did not exist before, so there were no project servers to preserve. User-level and plugin servers were not touched.

```json
{
  "mcpServers": {
    "blender": {
      "command": "C:\\Users\\hayth\\AppData\\Local\\Microsoft\\WinGet\\Links\\uvx.exe",
      "args": ["mcp-for-blender"],
      "env": {
        "BLENDER_HOST": "127.0.0.1",
        "BLENDER_PORT": "9876",
        "DISABLE_TELEMETRY": "true"
      }
    }
  }
}
```

The uvx path belongs to this Windows account. On another computer, change it.

## 4. Loading it in Claude Code

1. Keep Blender open. The add-on is set to start its server automatically. If it has not, press N in the 3D viewport, open **MCP for Blender**, and connect.
2. Start a new Claude Code session in `D:\Al Manar`.
3. Approve the `blender` project server when asked. `claude mcp get blender` currently reports `Pending approval`.
4. Ask for Blender scene information to confirm.

Approval was left to you on purpose: it decides whether this server may start in this project.

## 5. Tests through MCP

Every step used MCP tools called by Claude Code.

| Test | Tool | Result |
|---|---|---|
| Add-on status | `get_addon_status` | Passed: up to date, telemetry consent off |
| Scene information | `get_scene_info` | Passed: your scene with Cube, Light and Camera |
| Build test scene | `execute_blender_code` | Passed: bevelled cylinder, glossy coated red paint, key, fill and rim lights, camera |
| Read it back | `get_scene_info` | Passed: all 6 objects listed |
| Viewport screenshot | `look` (viewport) | Passed. It showed a perspective view, not the camera view the script had just set |
| Camera view | `look` (camera) | Passed: 16-sample EEVEE preview in 1.2 s |
| Save and clean up | `execute_blender_code` | Passed |

Separately from the MCP test, a background Blender run confirmed that the saved test file opens with its 6 objects and camera.

Files in `blender-tests/`:

- `mcp_connection_test.blend`
- `mcp_viewport_screenshot.png`
- `mcp_camera_render.jpg`

## 6. Your existing Blender work

Blender was open with an **unsaved** file. The test used a separate temporary scene, which was then removed. Object names, positions and mesh vertex counts in your scene matched before and after. Your file was not saved or replaced, so **it is still unsaved**; save it yourself if you need it.

## 7. Safety

| Setting | State |
|---|---|
| Remote connections | Off |
| Telemetry | Off in `.mcp.json`; consent is also off in Blender |
| Poly Haven, Sketchfab, Poly Pizza | Off |
| Hyper3D, Hunyuan3D, Tripo, Meshy, World Labs | Off |
| fal image and video, RenderBoy cloud rendering | Off |
| Company assets uploaded | None |

Keep in mind:

- The tools for generation and cloud rendering still appear in the list. Their services are off; do not enable them in Blender's MCP panel.
- The server can run any Python code in Blender with your user permissions. The local port has no password, so any program on this computer could use it while Blender is open. Save work before large MCP operations.
- Optional: adding `"BLENDER_MCP_SAFE_MODE": "true"` to `env` blocks scripts that use system, file or network modules. It was not enabled or tested.
- The package version is not pinned. To fix it at the tested version, use `"mcp-for-blender==2.6.4"` as the argument.
- An older `blender` entry remains in `%APPDATA%\Claude\claude_desktop_config.json`. It was left unchanged.

## 8. Troubleshooting and removal

| Problem | Fix |
|---|---|
| Server pending | Approve it in a new session |
| Could not connect to Blender | Open Blender and start the server from its MCP panel |
| uvx not found | Run `(Get-Command uvx).Source` and update the path in `.mcp.json` |

To remove it from this project:

```powershell
claude mcp remove blender -s project
```
