#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Antigravity Quick Lens — Cross-Platform Installer & Lifecycle Manager
Commands:
  python install.py install [--app-dir <path-to-resources/app>]
  python install.py uninstall [--app-dir <path-to-resources/app>]
  python install.py status [--app-dir <path-to-resources/app>]
"""
import argparse
import json
import os
import platform
import shutil
import sys
from pathlib import Path

if hasattr(sys.stdout, 'reconfigure'):
    try:
        sys.stdout.reconfigure(encoding='utf-8')
    except Exception:
        pass

REPO_DIR = Path(__file__).resolve().parent
HOME = Path.home()
CONFIG_DIR = HOME / '.gemini' / 'config'
PLUGIN_DIR = CONFIG_DIR / 'plugins' / 'antigravity-quick-lens'
USER_CONFIG_PATH = CONFIG_DIR / 'quick_lens.json'

IPC_START = '// === ANTIGRAVITY QUICK LENS IPC START ==='
IPC_END = '// === ANTIGRAVITY QUICK LENS IPC END ==='
PRELOAD_START = '// === ANTIGRAVITY QUICK LENS PRELOAD START ==='
PRELOAD_END = '// === ANTIGRAVITY QUICK LENS PRELOAD END ==='

COPY_ITEMS = ('plugin.json', 'assets', 'skills', 'src', 'examples', 'LICENSE', 'README.md')
IGNORE_PATTERNS = shutil.ignore_patterns('__pycache__', '*.pyc', '.git', 'node_modules', '*.bak', '*.tmp')


def detect_app_dir(explicit: str = '') -> Path | None:
    if explicit:
        p = Path(explicit).expanduser().resolve()
        if (p / 'dist' / 'ipcHandlers.js').is_file():
            return p
        if (p / 'resources' / 'app' / 'dist' / 'ipcHandlers.js').is_file():
            return p / 'resources' / 'app'
        return p

    candidates: list[Path] = []
    sys_name = platform.system()
    if sys_name == 'Windows':
        local = Path(os.environ.get('LOCALAPPDATA') or (HOME / 'AppData' / 'Local'))
        candidates.extend([
            local / 'Programs' / 'antigravity' / 'resources' / 'app',
            Path(r'C:\Program Files\Antigravity\resources\app'),
        ])
    elif sys_name == 'Darwin':
        candidates.extend([
            Path('/Applications/Antigravity.app/Contents/Resources/app'),
            HOME / 'Applications' / 'Antigravity.app' / 'Contents' / 'Resources' / 'app',
        ])
    else:
        candidates.extend([
            Path('/opt/Antigravity/resources/app'),
            Path('/usr/lib/antigravity/resources/app'),
            HOME / '.local' / 'share' / 'antigravity' / 'resources' / 'app',
        ])

    for c in candidates:
        if (c / 'dist' / 'ipcHandlers.js').is_file():
            return c
    return candidates[0] if candidates else None


def build_ipc_loader_snippet(plugin_dir: Path) -> str:
    main_ipc_js = str((plugin_dir / 'src' / 'main_ipc.cjs').resolve()).replace('\\', '\\\\')
    return (
        f'{IPC_START}\n'
        f'    try {{\n'
        f'        const __qlMain = require("{main_ipc_js}");\n'
        f'        if (__qlMain && typeof __qlMain.registerQuickLensIpc === "function") {{\n'
        f'            __qlMain.registerQuickLensIpc(electron_1);\n'
        f'        }}\n'
        f'    }} catch (__qlErr) {{\n'
        f'        console.error("[QuickLens] main IPC init failed:", __qlErr);\n'
        f'    }}\n'
        f'{IPC_END}'
    )


def build_preload_loader_snippet(plugin_dir: Path) -> str:
    preload_js = str((plugin_dir / 'src' / 'preload_bridge.cjs').resolve()).replace('\\', '\\\\')
    return (
        f'{PRELOAD_START}\n'
        f'(() => {{\n'
        f'    try {{\n'
        f'        const __qlPreload = require("{preload_js}");\n'
        f'        if (__qlPreload && typeof __qlPreload.initQuickLensPreload === "function") {{\n'
        f'            __qlPreload.initQuickLensPreload(typeof electron_1 !== "undefined" ? electron_1 : require("electron"));\n'
        f'        }}\n'
        f'    }} catch (__qlErr) {{\n'
        f'        console.error("[QuickLens] preload init failed:", __qlErr);\n'
        f'    }}\n'
        f'}})();\n'
        f'{PRELOAD_END}'
    )


def strip_marked_block(content: str, start_marker: str, end_marker: str) -> str:
    s_idx = content.find(start_marker)
    if s_idx == -1:
        return content
    e_idx = content.find(end_marker, s_idx)
    if e_idx == -1:
        return content
    cut_end = e_idx + len(end_marker)
    before = content[:s_idx].rstrip('\r\n')
    after = content[cut_end:].lstrip('\r\n')
    if before and after:
        return before + '\n' + after
    return before or after


def backup_once(file_path: Path):
    bak = file_path.with_suffix(file_path.suffix + '.quicklens.bak')
    if not bak.exists() and file_path.exists():
        shutil.copy2(file_path, bak)


def inject_ipc_handlers(ipc_js: Path, plugin_dir: Path):
    backup_once(ipc_js)
    content = ipc_js.read_text(encoding='utf-8', errors='ignore')
    content = strip_marked_block(content, IPC_START, IPC_END)
    snippet = build_ipc_loader_snippet(plugin_dir)

    reg_idx = content.find('function registerIpcHandlers')
    insert_pos = -1
    if reg_idx != -1:
        paren_pos = content.find('(', reg_idx)
        if paren_pos != -1:
            depth = 1
            j = paren_pos + 1
            while j < len(content) and depth > 0:
                if content[j] == '(':
                    depth += 1
                elif content[j] == ')':
                    depth -= 1
                j += 1
            brace_pos = content.find('{', j)
            if brace_pos != -1:
                insert_pos = brace_pos + 1

    if insert_pos != -1:
        content = content[:insert_pos] + '\n' + snippet + '\n' + content[insert_pos:]
    else:
        content = content.rstrip() + '\n\n' + snippet + '\n'

    ipc_js.write_text(content, encoding='utf-8')


def inject_preload(preload_js: Path, plugin_dir: Path):
    backup_once(preload_js)
    content = preload_js.read_text(encoding='utf-8', errors='ignore')
    content = strip_marked_block(content, PRELOAD_START, PRELOAD_END)
    snippet = build_preload_loader_snippet(plugin_dir)
    content = content.rstrip() + '\n\n' + snippet + '\n'
    preload_js.write_text(content, encoding='utf-8')


def copy_plugin_files():
    PLUGIN_DIR.mkdir(parents=True, exist_ok=True)
    for item in COPY_ITEMS:
        src = REPO_DIR / item
        dst = PLUGIN_DIR / item
        if not src.exists() or src.resolve() == dst.resolve():
            continue
        if src.is_dir():
            shutil.copytree(src, dst, dirs_exist_ok=True, ignore=IGNORE_PATTERNS)
        else:
            shutil.copy2(src, dst)


def ensure_default_user_config():
    if USER_CONFIG_PATH.exists():
        return
    CONFIG_DIR.mkdir(parents=True, exist_ok=True)
    example = REPO_DIR / 'examples' / 'config.example.json'
    if example.is_file():
        data = json.loads(example.read_text(encoding='utf-8'))
        if isinstance(data.get('translate'), dict) and data['translate'].get('apiKey') == 'YOUR_API_KEY_HERE':
            data['translate']['apiKey'] = ''
        USER_CONFIG_PATH.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


def cmd_install(app_dir_arg: str):
    copy_plugin_files()
    ensure_default_user_config()
    print(f'[QuickLens] Plugin files deployed to: {PLUGIN_DIR}')

    app_dir = detect_app_dir(app_dir_arg)
    if not app_dir or not (app_dir / 'dist' / 'ipcHandlers.js').is_file():
        print('[QuickLens] Warning: Unpacked Antigravity resources/app/dist not found.')
        print('            If your installation runs from app.asar, extract it first or pass --app-dir <path>.')
        print('            Skill & plugin manifest are installed, but desktop UI hooks were skipped.')
        return 1

    ipc_js = app_dir / 'dist' / 'ipcHandlers.js'
    preload_js = app_dir / 'dist' / 'preload.js'
    inject_ipc_handlers(ipc_js, PLUGIN_DIR)
    inject_preload(preload_js, PLUGIN_DIR)
    print(f'[QuickLens] Patched main IPC:    {ipc_js}')
    print(f'[QuickLens] Patched preload:     {preload_js}')
    print(f'[QuickLens] User config path:    {USER_CONFIG_PATH}')
    print('[QuickLens] Done! Fully quit and relaunch Antigravity to activate Quick Lens.')
    return 0


def cmd_uninstall(app_dir_arg: str):
    app_dir = detect_app_dir(app_dir_arg)
    if app_dir:
        ipc_js = app_dir / 'dist' / 'ipcHandlers.js'
        preload_js = app_dir / 'dist' / 'preload.js'
        if ipc_js.is_file():
            cleaned = strip_marked_block(ipc_js.read_text(encoding='utf-8', errors='ignore'), IPC_START, IPC_END)
            ipc_js.write_text(cleaned, encoding='utf-8')
            print(f'[QuickLens] Removed IPC hook from: {ipc_js}')
        if preload_js.is_file():
            cleaned = strip_marked_block(preload_js.read_text(encoding='utf-8', errors='ignore'), PRELOAD_START, PRELOAD_END)
            preload_js.write_text(cleaned, encoding='utf-8')
            print(f'[QuickLens] Removed preload hook from: {preload_js}')

    if PLUGIN_DIR.exists():
        shutil.rmtree(PLUGIN_DIR, ignore_errors=True)
        print(f'[QuickLens] Removed plugin directory: {PLUGIN_DIR}')
    print('[QuickLens] Uninstall complete (your personal quick_lens.json config was preserved).')
    return 0


def cmd_status(app_dir_arg: str):
    app_dir = detect_app_dir(app_dir_arg)
    ipc_hooked = False
    preload_hooked = False
    if app_dir:
        ipc_js = app_dir / 'dist' / 'ipcHandlers.js'
        preload_js = app_dir / 'dist' / 'preload.js'
        if ipc_js.is_file():
            ipc_hooked = IPC_START in ipc_js.read_text(encoding='utf-8', errors='ignore')
        if preload_js.is_file():
            preload_hooked = PRELOAD_START in preload_js.read_text(encoding='utf-8', errors='ignore')

    report = {
        'plugin_installed': (PLUGIN_DIR / 'plugin.json').is_file(),
        'plugin_dir': str(PLUGIN_DIR),
        'user_config_exists': USER_CONFIG_PATH.is_file(),
        'user_config_path': str(USER_CONFIG_PATH),
        'detected_app_dir': str(app_dir) if app_dir else '',
        'ipc_hooked': ipc_hooked,
        'preload_hooked': preload_hooked,
    }
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return 0


def main():
    parser = argparse.ArgumentParser(description='Antigravity Quick Lens Installer')
    parser.add_argument('action', choices=['install', 'uninstall', 'status'])
    parser.add_argument('--app-dir', default='', help='Optional path to Antigravity resources/app directory')
    args = parser.parse_args()

    if args.action == 'install':
        sys.exit(cmd_install(args.app_dir))
    elif args.action == 'uninstall':
        sys.exit(cmd_uninstall(args.app_dir))
    else:
        sys.exit(cmd_status(args.app_dir))


if __name__ == '__main__':
    main()
