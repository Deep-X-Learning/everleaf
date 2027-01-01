import {latexCompletions} from './latex-completion.js?v=2';
import {sourceSearch} from './source-search.js?v=1'
import {searchPdfText} from './pdf-search.js?v=5';
import {writeSnapshot,saveBatch,responseOrder} from './request-order.js?v=saveguard8';
import {assetPane,isFigure,assetBlob} from './project-asset.js?v=3';
import {editPath,reviewPath,eyePath} from './reader-icons.js?v=viewdetail1'
import {divider as paneDivider,dragPane} from './desk-split.js?v=track3'
import {readerBuild} from './reader-build.js?v=preview14'
let viewerBuild
import {navigation,sourcePosition,sourceLine,clickedText} from './pdf-navigation.js?v=sync29'
import {fileDialog} from './add-files.js?v=dialog27';
import {pdfLinks} from './pdf-links.js?v=linknav2';
import {equationPreview,editTerms,watchActivity} from './settings-tools.js?v=revoke2';
import {activeFor,configureProofreading} from './ai-proofread.js?v=aiwrite1';
import {messages,artifacts,renderMessages,fillOutputs,resolveLogPath} from './compile-output.js?v=outputs5';
import {preferences as localStorage,flushPreferences,refreshPreferences} from './account-store.js?v=revoke2';
const accountRoot=document.documentElement.dataset;
import {bindWorkspace,workspaceFetch} from './workspace-request.js?v=1';
// ══════════════════════════════════════════
// i18n
// ══════════════════════════════════════════
const I18N = {
  en: {
    compile: "Recompile",
    compiling: "Compiling...",
    clean: "Clean",
    cleaned: "Cleaned {n} file(s)",
    save: "Save",
    commit: "Commit",
    push: "Push",
    changes: "Changes",
    history: "History",
    press_new_key: "Press new key...",
    reset_keybinding: "Reset",
    no_commits: "No commits yet",
    loading: "Loading...",
    empty_commit: "Empty commit",
    theme: "Theme",
    theme_group_light: "Light",
    theme_group_dark: "Dark",
    theme_light: "Light",
    theme_paper: "Paper",
    theme_mint: "Mint",
    theme_indigo_dark: "Indigo Dark",
    theme_dracula: "Dracula",
    theme_nord: "Nord",
    highlight_schema: "Highlight",
    highlight_default: "Default",
    highlight_solarized: "Solarized",
    highlight_gruvbox: "Gruvbox",
    highlight_dracula: "Dracula",
    language: "Language",
    docker_image: "Image",
    use_docker: "Docker",
    show_debian: "Show Debian",
    file_changed_externally: "File changed externally",
    reload: "Reload",
    dismiss: "Dismiss",
    js_modules: "JS Modules",
    update: "Update",
    downloading: "Downloading...",
    vendor_local: "Local",
    vendor_cdn: "CDN fallback",
    http_proxy: "HTTP Proxy",
    files: "Files",
    no_pdf: "No PDF",
    refresh: "Refresh",
    fit: "Fit",
    comfort: "Comfort",
    compile_to_preview: "Compile to see PDF preview",
    compile_log: "Compile Log",
    copy_log: "Copy log",
    log_copied: "Log copied to clipboard",
    copy: "Copy",
    ready: "Ready",
    projects: "Projects",
    new_project: "New Project",
    new_project_title: "New Project",
    project_name: "Project name",
    project_path: "Project path",
    open_folder: "Open Folder",
    open_folder_title: "Open Folder",
    select_this_folder: "Select This Folder",
    rename_project: "Rename",
    rename_project_title: "Rename Project",
    remove_project: "Remove Project",
    remove_project_title: "Remove Project",
    remove_project_confirm: "Remove \"{name}\" from the project list?",
    delete_files_too: "Also delete project files from disk",
    remove: "Remove",
    parent_dir: "Parent directory",
    create: "Create",
    cancel: "Cancel",
    new_file_title: "New File",
    new_folder_title: "New folder",
    filename: "filename.tex",
    foldername: "Folder name",
    git_commit_title: "Git Commit",
    commit_message: "Commit message",
    saved: "Saved",
    committed: "Committed",
    no_changes: "No changes",
    no_diff: "No diff",
    diff_staged: "Staged changes",
    diff_unstaged: "Unstaged changes",
    diff_new_file: "New file",
    diff_no_changes: "No changes in this file",
    no_files_selected: "No files selected",
    files_selected: "file(s) selected",
    commit_selected: "Commit Selected",
    pushing: "Pushing...",
    pushed: "Pushed",
    switch_branch: "Switch branch",
    new_branch: "+ New branch",
    create_branch: "Create branch",
    branch_name: "Branch name",
    start_point: "Start point (optional)",
    branch_created: "Branch created",
    branch_deleted: "Branch deleted",
    branch_switched: "Switched to",
    delete_branch: "Delete branch",
    confirm_delete_branch: "Delete branch \"{name}\"?",
    versions: "Versions",
    add_worktree: "+ Add worktree",
    worktree_created: "Worktree created",
    worktree_removed: "Worktree removed",
    remove_worktree: "Remove worktree",
    confirm_remove_worktree: "Remove worktree for branch \"{name}\"?",
    no_worktrees: "No additional worktrees",
    worktree_main: "main",
    worktree_switching: "Switching worktree...",
    open_as_worktree: "Open as worktree",
    create_worktree: "Create worktree",
    select_branch: "Branch",
    unsaved_changes: "You have unsaved changes in the editor",
    save_and_continue: "Save & Continue",
    discard_and_continue: "Continue without saving",
    dirty_working_tree: "You have uncommitted changes",
    dirty_working_tree_desc: "Choose how to handle your changes before switching.",
    dirty_stash_and_switch: "Stash & Switch",
    dirty_discard_and_switch: "Switch anyway",
    cancel: "Cancel",
    local_branches: "Local",
    remote_branches: "Remote",
    stashing: "Stashing...",
    switching: "Switching...",
    compile_success: "Compilation successful",
    compile_failed: "Compilation failed",
    compile_cancelled: "Compilation cancelled",
    compile_error: "Compile error",
    connection_lost: "Compilation connection lost",
    loading_pdf: "Loading PDF...",
    loading: "Loading",
    pdf_error: "Failed to load PDF",
    pages: "page(s)",
    prev_page: "Previous page",
    next_page: "Next page",
    search_files: "Search files...",
    search_projects: "Search projects...",
    rename: "Rename",
    delete: "Delete",
    new_file_here: "New file here",
    new_folder_here: "New folder here",
    upload_here: "Upload here",
    download: "Download",
    rename_title: "Rename",
    new_name: "New name",
    confirm_delete: "Delete \"{name}\"?",
    deleted: "Deleted",
    renamed: "Renamed",
    uploaded: "Uploaded {n} file(s)",
    open: "Open",
    settings: "Settings",
    editor_font_size: "Font size",
    auto_save: "Auto save",
    off: "Off",
    collapse_all: "Collapse all",
    main_file: "Main file",
    auto_compile: "Auto",
    auto_compile_title: "Auto compile on save",
    engine: "Engine",
    clean_title: "Remove build artifacts",
    toggle_log: "Toggle log",
    grid_view: "Grid view",
    list_view: "List view",
    refresh: "Refresh",
    zoom_in: "Zoom in",
    zoom_out: "Zoom out",
    fit_width: "Fit width",
    comfort_width: "Comfortable width",
    toggle_hd: "Toggle HD/Fast",
    git_repo: "Git repository",
    keyboard_shortcuts: "Keyboard Shortcuts",
    shortcut_editing: "Editing",
    shortcut_compile: "Compile & Build",
    shortcut_git: "Git",
    shortcut_navigation: "Navigation",
    shortcut_general: "General",
    sc_save: "Save and recompile",
    sc_find: "Find and replace",
    sc_replace: "Find & Replace",
    sc_compile: "Compile",
    sc_files_tab: "Files tab",
    sc_git_tab: "Git tab",
    sc_commit: "Commit",
    sc_push: "Push",
    sc_close: "Close dialog / Escape",
    sc_shortcuts: "Show shortcuts",
    sc_synctex: "Jump to source (click on PDF)",
    pdf_canvas_title: "Double-click to jump to source",
    sc_forward_search: "Jump to PDF",
    shortcut_pdf: "PDF Preview",
    search_files_title: "Search files",
    upload_file_title: "Upload file",
    locate_in_tree: "Locate in tree",
    close_file: "Close file",
    refresh_diff: "Refresh diff",
    close_diff: "Close diff",
    toggle_sidebar: "Toggle sidebar",
    toggle_sidebar_shortcut: "Toggle sidebar",
    toggle_pdf: "Toggle PDF panel",
    image_error: "Failed to load image",
    binary_not_supported: "Binary file — cannot open in editor",
    registry_mirror: "Registry Mirror",
    more_actions: "More actions",
    pane_files: "Files",
    pane_editor: "Editor",
    pane_pdf: "PDF",
    close_settings: "Close settings",
    apply: "Apply",
    pull: "Pull",
    pulling_image: "Pulling image...",
    pull_success: "Image pulled successfully",
    pull_failed: "Failed to pull image",
    pull_cancelled: "Image pull cancelled",
    image_removed: "Image removed",
    remove_failed: "Failed to remove image",
    confirm_rmi: "Remove local image \"{name}\"?",
    search: "Search",
    search_in_project: "Search in project",
    search_in_project_placeholder: "Search all project files", match_case:"Match case", match_regex:"Use regular expression", match_word:"Match whole word",
    no_results: "No results",
    search_summary: "{n} result(s) in {f} file(s)",
    results_truncated: "Results truncated (max {n})",
    sc_search_tab: "Search tab",
    layout_editor: "Editor only",
    layout_split: "Split view",
    layout_pdf: "PDF only",
    sc_toggle_log: "Toggle compile log",
    sc_toggle_sidebar: "Toggle sidebar",
    sc_layout_editor: "Editor only layout",
    sc_layout_split: "Split layout",
    sc_layout_pdf: "PDF only layout",
    sc_layout_detach: "Open PDF in separate tab",
    sc_layout_focus: "Focus mode",
    shortcut_layout: "Layout",
    outline: "Outline",
    outline_no_file: "Open a .tex file to see outline",
    outline_no_sections: "No sections found",
    sc_outline_tab: "Outline tab",
    close_tab: "Close tab",
    close_other_tabs: "Close other tabs",
    close_all_tabs: "Close all tabs",
    tab_unsaved_confirm: "\"{name}\" has unsaved changes. Close anyway?",
    sc_next_tab: "Next tab",
    sc_prev_tab: "Previous tab",
    sc_close_tab: "Close current tab",
    sc_quick_open: "Quick open file",
    quick_open_placeholder: "Type a file name…",
    quick_open_no_results: "No matching files",
    quick_open_hint_nav: "navigate",
    quick_open_hint_open: "open",
    quick_open_hint_close: "close",
    quick_open_actions_placeholder: "Type an action…",
    quick_open_no_actions: "No matching actions",
    quick_open_no_project: "Open a project first",
    quick_open_actions_hint: "> actions",
    action_switch_project: "Switch to {name}",
    action_toggle_pdf: "Toggle PDF pane",
    action_toggle_log: "Toggle compile log",
    action_compile: "Compile project",
    action_toggle_sidebar: "Toggle sidebar",
    action_settings: "Open settings",
    action_api_docs: "Open API schema",
    action_copy_link: "Copy link to current location",
    action_home: "Show project list",
    copy_link: "Copy link",
    link_copied: "Link copied",
    deep_link_project_missing: "Project not found: {name}",
    deep_link_file_missing: "File not found: {file}",
    auth_title: "Authentication required",
    auth_hint: "Enter the server token. It is used only for this sign-in request.",
    auth_token_label: "Access token",
    auth_submit: "Sign in",
    auth_invalid: "Invalid token",
    api_access: "API access",
    auth_state: "Authentication",
    auth_none: "No token configured",
    auth_token_required: "Token required",
    auth_signed_in: "Signed in",
    sign_out: "Sign out",
    load_error: "Failed to load",
    pdf_search_title: "Search in PDF",
    pdf_search_placeholder: "Search in PDF...",
    pdf_search_prev: "Previous match",
    pdf_search_next: "Next match",
    pdf_search_close: "Close search",
    pdf_search_pending: "Searching…",
    pdf_search_no_results: "No results",
    pdf_search_count: "{current} of {total}",
    sc_pdf_search: "Search in PDF",
    word_count: "Word Count",
    wc_words_in_text: "Words in text",
    wc_words_in_headers: "Words in headers",
    wc_words_outside_text: "Words outside text",
    wc_words_in_captions: "Words in captions",
    wc_math_inline: "Math inlines",
    wc_math_display: "Math displayed",
    wc_total: "Total",
    wc_loading: "Counting words...",
    wc_error: "Word count failed",
    export_zip: "Export ZIP",
    show_artifacts: "Show build artifacts",
    hide_artifacts: "Hide build artifacts",
    build_artifacts: "Build artifacts",
    sources_only: "Sources only",
    commit_artifacts_blocked: "Refusing to commit build artifacts",
    stop_tracking_artifacts: "Stop tracking build artifacts",
    ignore_confirm: "Add {added} .gitignore patterns and stop tracking {removed} files.",
    ignore_done: "Updated .gitignore; stopped tracking {removed} files",
    ignore_none: "Nothing to change",
    sort_last_opened: "Last opened",
    sort_name: "Name",
    open: "Open",
    sort_projects: "Sort projects",
    export_zip_title: "Export project as ZIP",
  },
  zh: {
    compile: "重新编译",
    compiling: "编译中...",
    clean: "清理",
    cleaned: "已清理 {n} 个文件",
    save: "保存",
    commit: "提交",
    push: "推送",
    changes: "变更",
    history: "历史",
    press_new_key: "按下新按键...",
    reset_keybinding: "重置",
    no_commits: "暂无提交",
    loading: "加载中...",
    empty_commit: "空提交",
    theme: "主题",
    theme_group_light: "明亮",
    theme_group_dark: "深色",
    theme_light: "明亮",
    theme_paper: "纸张",
    theme_mint: "薄荷",
    theme_indigo_dark: "靛蓝深色",
    theme_dracula: "德古拉",
    theme_nord: "北境",
    highlight_schema: "高亮",
    highlight_default: "默认",
    highlight_solarized: "Solarized",
    highlight_gruvbox: "Gruvbox",
    highlight_dracula: "Dracula",
    language: "语言",
    docker_image: "镜像",
    use_docker: "Docker",
    show_debian: "显示 Debian",
    file_changed_externally: "文件已被外部修改",
    reload: "重新加载",
    dismiss: "忽略",
    js_modules: "JS 模块",
    update: "更新",
    downloading: "下载中...",
    vendor_local: "本地",
    vendor_cdn: "CDN 回退",
    http_proxy: "HTTP 代理",
    files: "文件",
    no_pdf: "无 PDF",
    refresh: "刷新",
    fit: "适宽",
    comfort: "舒适",
    compile_to_preview: "编译后预览 PDF",
    compile_log: "编译日志",
    copy_log: "复制日志",
    log_copied: "日志已复制到剪贴板",
    copy: "复制",
    ready: "就绪",
    projects: "项目",
    new_project: "新建项目",
    new_project_title: "新建项目",
    project_name: "项目名称",
    project_path: "项目路径",
    open_folder: "打开文件夹",
    open_folder_title: "打开文件夹",
    select_this_folder: "选择此文件夹",
    rename_project: "重命名",
    rename_project_title: "重命名项目",
    remove_project: "移除项目",
    remove_project_title: "移除项目",
    remove_project_confirm: "从项目列表中移除 \"{name}\"？",
    delete_files_too: "同时从磁盘删除项目文件",
    remove: "移除",
    parent_dir: "上级目录",
    create: "创建",
    cancel: "取消",
    new_file_title: "新建文件",
    new_folder_title: "新建文件夹",
    filename: "文件名.tex",
    foldername: "文件夹名称",
    git_commit_title: "Git 提交",
    commit_message: "提交信息",
    saved: "已保存",
    committed: "已提交",
    no_changes: "无更改",
    no_diff: "无差异",
    diff_staged: "暂存的更改",
    diff_unstaged: "未暂存的更改",
    diff_new_file: "新文件",
    diff_no_changes: "此文件无更改",
    no_files_selected: "未选择文件",
    files_selected: "个文件已选择",
    commit_selected: "提交所选",
    pushing: "推送中...",
    pushed: "已推送",
    switch_branch: "切换分支",
    new_branch: "+ 新建分支",
    create_branch: "创建分支",
    branch_name: "分支名称",
    start_point: "起始点（可选）",
    branch_created: "分支已创建",
    branch_deleted: "分支已删除",
    branch_switched: "已切换至",
    delete_branch: "删除分支",
    confirm_delete_branch: "确认删除分支「{name}」？",
    versions: "版本",
    add_worktree: "+ 添加工作树",
    worktree_created: "工作树已创建",
    worktree_removed: "工作树已移除",
    remove_worktree: "移除工作树",
    confirm_remove_worktree: "确认移除分支「{name}」的工作树？",
    no_worktrees: "暂无其他工作树",
    worktree_main: "主",
    worktree_switching: "切换工作树中...",
    open_as_worktree: "在工作树中打开",
    create_worktree: "创建工作树",
    select_branch: "分支",
    unsaved_changes: "编辑器中有未保存的更改",
    save_and_continue: "保存并继续",
    discard_and_continue: "不保存直接继续",
    dirty_working_tree: "存在未提交的更改",
    dirty_working_tree_desc: "请选择如何处理更改后再切换。",
    dirty_stash_and_switch: "暂存并切换",
    dirty_discard_and_switch: "直接切换",
    cancel: "取消",
    local_branches: "本地",
    remote_branches: "远程",
    stashing: "暂存中...",
    switching: "切换中...",
    compile_success: "编译成功",
    compile_failed: "编译失败",
    compile_cancelled: "编译已取消",
    compile_error: "编译错误",
    connection_lost: "编译连接断开",
    loading_pdf: "加载 PDF...",
    loading: "加载中",
    pdf_error: "PDF 加载失败",
    pages: "页",
    prev_page: "上一页",
    next_page: "下一页",
    search_files: "搜索文件...",
    search_projects: "搜索项目...",
    rename: "重命名",
    delete: "删除",
    new_file_here: "在此新建文件",
    new_folder_here: "在此新建文件夹",
    upload_here: "上传到此处",
    download: "下载",
    rename_title: "重命名",
    new_name: "新名称",
    confirm_delete: "删除 \"{name}\"？",
    deleted: "已删除",
    renamed: "已重命名",
    uploaded: "已上传 {n} 个文件",
    open: "打开",
    settings: "设置",
    editor_font_size: "字号",
    auto_save: "自动保存",
    off: "关闭",
    collapse_all: "全部折叠",
    main_file: "主文件",
    auto_compile: "自动",
    auto_compile_title: "保存后自动编译",
    engine: "引擎",
    clean_title: "清理构建产物",
    toggle_log: "切换日志",
    grid_view: "网格视图",
    list_view: "列表视图",
    refresh: "刷新",
    zoom_in: "放大",
    zoom_out: "缩小",
    fit_width: "适应宽度",
    comfort_width: "舒适宽度",
    toggle_hd: "高清/快速切换",
    git_repo: "Git 仓库",
    keyboard_shortcuts: "键盘快捷键",
    shortcut_editing: "编辑",
    shortcut_compile: "编译与构建",
    shortcut_git: "Git",
    shortcut_navigation: "导航",
    shortcut_general: "通用",
    sc_save: "保存并重新编译",
    sc_find: "查找与替换",
    sc_replace: "查找与替换",
    sc_compile: "编译",
    sc_files_tab: "文件标签",
    sc_git_tab: "Git 标签",
    sc_commit: "提交",
    sc_push: "推送",
    sc_close: "关闭对话框 / 退出",
    sc_shortcuts: "显示快捷键",
    sc_synctex: "跳转到源码（点击 PDF）",
    pdf_canvas_title: "双击跳转到源码",
    sc_forward_search: "跳转到 PDF",
    shortcut_pdf: "PDF 预览",
    search_files_title: "搜索文件",
    upload_file_title: "上传文件",
    locate_in_tree: "在文件树中定位",
    close_file: "关闭文件",
    refresh_diff: "刷新差异",
    close_diff: "关闭差异",
    toggle_sidebar: "切换侧边栏",
    toggle_sidebar_shortcut: "切换侧边栏",
    toggle_pdf: "切换 PDF 面板",
    image_error: "图片加载失败",
    binary_not_supported: "二进制文件 — 无法在编辑器中打开",
    registry_mirror: "镜像仓库",
    more_actions: "更多操作",
    pane_files: "文件",
    pane_editor: "编辑器",
    pane_pdf: "PDF",
    close_settings: "关闭设置",
    apply: "应用",
    pull: "拉取",
    pulling_image: "正在拉取镜像...",
    pull_success: "镜像拉取成功",
    pull_failed: "镜像拉取失败",
    pull_cancelled: "镜像拉取已取消",
    image_removed: "镜像已删除",
    remove_failed: "删除镜像失败",
    confirm_rmi: "删除本地镜像 \"{name}\"？",
    search: "搜索",
    search_in_project: "在项目中搜索",
    search_in_project_placeholder: "搜索项目中的所有文件", match_case:"区分大小写", match_regex:"使用正则表达式", match_word:"全词匹配",
    no_results: "无结果",
    search_summary: "{f} 个文件中找到 {n} 个结果",
    results_truncated: "结果已截断（上限 {n}）",
    sc_search_tab: "搜索标签",
    layout_editor: "仅编辑器",
    layout_split: "分屏视图",
    layout_pdf: "仅 PDF",
    sc_toggle_log: "切换编译日志",
    sc_toggle_sidebar: "切换侧边栏",
    sc_layout_editor: "仅编辑器布局",
    sc_layout_split: "分屏布局",
    sc_layout_pdf: "仅 PDF 布局",
    sc_layout_detach: "在新标签页打开 PDF",
    sc_layout_focus: "专注模式",
    shortcut_layout: "布局",
    outline: "大纲",
    outline_no_file: "打开 .tex 文件以查看大纲",
    outline_no_sections: "未找到章节",
    sc_outline_tab: "大纲标签",
    close_tab: "关闭标签",
    close_other_tabs: "关闭其他标签",
    close_all_tabs: "关闭所有标签",
    tab_unsaved_confirm: "\"{name}\" 有未保存的更改。仍要关闭吗？",
    sc_next_tab: "下一个标签",
    sc_prev_tab: "上一个标签",
    sc_close_tab: "关闭当前标签",
    sc_quick_open: "快速打开文件",
    quick_open_placeholder: "输入文件名…",
    quick_open_no_results: "没有匹配的文件",
    quick_open_hint_nav: "导航",
    quick_open_hint_open: "打开",
    quick_open_hint_close: "关闭",
    quick_open_actions_placeholder: "输入操作…",
    quick_open_no_actions: "没有匹配的操作",
    quick_open_no_project: "请先打开项目",
    quick_open_actions_hint: "> 操作",
    action_switch_project: "切换到 {name}",
    action_toggle_pdf: "切换 PDF 面板",
    action_toggle_log: "切换编译日志",
    action_compile: "编译项目",
    action_toggle_sidebar: "切换侧边栏",
    action_settings: "打开设置",
    action_api_docs: "打开 API schema",
    action_copy_link: "复制当前位置链接",
    action_home: "显示项目列表",
    copy_link: "复制链接",
    link_copied: "链接已复制",
    deep_link_project_missing: "未找到项目：{name}",
    deep_link_file_missing: "未找到文件：{file}",
    auth_title: "需要身份验证",
    auth_hint: "输入服务器令牌，仅用于本次登录请求。",
    auth_token_label: "访问令牌",
    auth_submit: "登录",
    auth_invalid: "令牌无效",
    api_access: "API 访问",
    auth_state: "身份验证",
    auth_none: "未配置令牌",
    auth_token_required: "需要令牌",
    auth_signed_in: "已登录",
    sign_out: "退出登录",
    load_error: "加载失败",
    pdf_search_title: "在 PDF 中搜索",
    pdf_search_placeholder: "在 PDF 中搜索...",
    pdf_search_prev: "上一个匹配",
    pdf_search_next: "下一个匹配",
    pdf_search_close: "关闭搜索",
    pdf_search_pending: "搜索中…",
    pdf_search_no_results: "无结果",
    pdf_search_count: "{current} / {total}",
    sc_pdf_search: "在 PDF 中搜索",
    word_count: "字数统计",
    wc_words_in_text: "正文字数",
    wc_words_in_headers: "标题字数",
    wc_words_outside_text: "正文外字数",
    wc_words_in_captions: "图表标题字数",
    wc_math_inline: "行内公式",
    wc_math_display: "行间公式",
    wc_total: "合计",
    wc_loading: "正在统计字数...",
    wc_error: "字数统计失败",
    export_zip: "导出 ZIP",
    show_artifacts: "显示构建产物",
    hide_artifacts: "隐藏构建产物",
    build_artifacts: "构建产物",
    sources_only: "仅选源文件",
    commit_artifacts_blocked: "拒绝提交构建产物",
    stop_tracking_artifacts: "停止跟踪构建产物",
    ignore_confirm: "将添加 {added} 条 .gitignore 规则，并停止跟踪 {removed} 个文件。",
    ignore_done: "已更新 .gitignore，停止跟踪 {removed} 个文件",
    ignore_none: "无需更改",
    sort_last_opened: "最近打开",
    sort_name: "名称",
    open: "打开",
    sort_projects: "项目排序",
    export_zip_title: "导出项目为 ZIP",
  },
};

let currentLang = localStorage.getItem("tinyleaf-lang") || "en";

function t(key) { return I18N[currentLang]?.[key] || I18N.en[key] || key; }

function applyI18n() {
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.getAttribute("data-i18n");
    const val = t(key);
    if (el.tagName === "INPUT") el.placeholder = val;
    else el.textContent = val;
  });
  document.querySelectorAll("[data-i18n-title]").forEach((el) => {
    el.title = t(el.getAttribute("data-i18n-title"));
  });
  // Controls with a localized title and an existing aria-label must keep both
  // in sync; otherwise a static English label survives a language switch.
  document.querySelectorAll("[data-i18n-title][aria-label]").forEach((el) => {
    el.setAttribute("aria-label", el.title);
  });
  document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
    el.placeholder = t(el.getAttribute("data-i18n-placeholder"));
  });
  // Icon-only controls: mirror the localized title into aria-label so screen
  // readers get a name even though the button has no text.
  document.querySelectorAll("button[title], [role='button'][title]").forEach((el) => {
    if (!el.getAttribute("aria-label") && !el.textContent.trim()) {
      el.setAttribute("aria-label", el.title);
    }
  });
  document.querySelectorAll("[data-i18n-label]").forEach((el) => {
    el.setAttribute("aria-label", t(el.getAttribute("data-i18n-label")));
  });
}

function setLang(lang) {
  currentLang = lang;
  localStorage.setItem("tinyleaf-lang", lang);
  document.getElementById("lang-select").value = lang;
  applyI18n();
  translateDesk();
  updateArtifactToggle();
  renderThemeOptions();
  renderHighlightOptions();
}

// ══════════════════════════════════════════
// The per-mode editor choices are independent from the workspace palette.
import editorThemes from './editor-palettes.js';
const palettes={
  light:{
    '--bg':'#fff','--bg-card':'#f4f5f6','--bg-hover':'#e7e9ee','--border':'#d0d5dd',
    '--text':'#1b222c','--text-dim':'#495365','--accent':'#098842','--accent-hover':'#1e6b41',
    '--green':'#098842','--red':'#b82d35','--orange':'#946800','--blue':'#285dc1'
  },
  dark:{
    '--bg':'#1b222c','--bg-card':'#2f3a4c','--bg-hover':'#495365','--border':'#495365',
    '--text':'#f4f5f6','--text-dim':'#d0d5dd','--accent':'#53b57f','--accent-hover':'#86caa5',
    '--green':'#53b57f','--red':'#ff8585','--orange':'#ffcb68','--blue':'#8bbaff'
  }
};
const osDark=matchMedia('(prefers-color-scheme: dark)');
let currentTheme=localStorage.getItem('desk-overall')||localStorage.getItem('home-theme')||'dark';
const activeShade=()=>currentTheme==='system'?(osDark.matches?'dark':'light'):currentTheme;
function editorChoice(shade){
  const value=localStorage.getItem('desk-editor-'+shade);
  if(Object.hasOwn(editorThemes,value))return value;
  return document.documentElement.classList.contains('team-view')?'eclipse':'textmate';
}
let currentHighlightSchema=editorChoice(activeShade());
function setTheme(name,persist=true){
  if(!['system','light','dark'].includes(name))return;
  currentTheme=name;
  if(persist){localStorage.setItem('desk-overall',name);localStorage.setItem('home-theme',name)}
  const shade=activeShade(),root=document.documentElement;
  root.dataset.shade=shade;
  root.style.colorScheme=shade;
  for(const [key,value] of Object.entries(palettes[shade]))root.style.setProperty(key,value);
  document.getElementById('theme-select').value=name;
  applyEditorChoice();
  renderHighlightOptions();
}
function renderThemeOptions(){
  const select=document.getElementById('theme-select');
  select.replaceChildren();
  for(const [key,en,zh] of [['light','Light','浅色'],['dark','Dark','深色'],['system','System','跟随系统']])
    select.add(new Option(currentLang==='zh'?zh:en,key));
  select.value=currentTheme;
}
function initThemeSelect(){
  const select=document.getElementById('theme-select');
  renderThemeOptions();
  select.onchange=()=>setTheme(select.value);
  osDark.addEventListener('change',()=>{if(currentTheme==='system')setTheme('system',false)});
}
function renderHighlightOptions(){
  const split=currentTheme==='system'&&document.getElementById('editor-light-theme');
  for(const [id,mode] of [['highlight-select',null],['editor-light-theme','light'],['editor-dark-theme','dark']]){
    const select=document.getElementById(id);
    if(!select)continue;
    const row=select.closest('.pref-row');
    if(row)row.hidden=mode?!split:!!split;
    select.replaceChildren();
    for(const dark of [false,true]){
      const group=document.createElement('optgroup');
      group.label=currentLang==='zh'?(dark?'深色主题':'浅色主题'):(dark?'Dark themes':'Light themes');
      for(const [key,theme] of Object.entries(editorThemes)){
        if(theme.dark!==dark)continue;
        group.append(new Option(key==='overleaf'?'overleaf light':key.replaceAll('_',' '),key));
      }
      select.append(group);
    }
    select.value=editorChoice(mode||activeShade());
    select.onchange=()=>{
      localStorage.setItem('desk-editor-'+(mode||activeShade()),select.value);
      applyEditorChoice();
      renderHighlightOptions();
    };
  }
}
function applyEditorChoice(){
  currentHighlightSchema=editorChoice(activeShade());
  document.documentElement.dataset.editorTheme=currentHighlightSchema;
  for(const {view} of S.editors.values())
    view.dispatch({effects:highlightCompartment.reconfigure(highlightExtension())});
}
// ══════════════════════════════════════════
// Module loader: local vendor first, CDN fallback
// ══════════════════════════════════════════
const VENDOR = "/vendor/";
const CDN = "https://esm.sh/";

async function loadMod(localFile, cdnPath) {
  try { return await import(VENDOR + localFile); }
  catch { return await import(CDN + cdnPath); }
}

// ── PDF.js ──
const pdfjsLib = await loadMod("pdfjs.js", "pdfjs-dist@4.9.155/build/pdf.min.mjs");
{
  let workerSrc = CDN + "pdfjs-dist@4.9.155/build/pdf.worker.min.mjs";
  try {
    const r = await workspaceFetch(VENDOR + "pdfjs-worker.js", { method: "HEAD" });
    if (r.ok) workerSrc = VENDOR + "pdfjs-worker.js";
  } catch {}
  pdfjsLib.GlobalWorkerOptions.workerSrc = workerSrc;
}

// ── CodeMirror 6 ──
const [
  { EditorView, Decoration, WidgetType, ViewPlugin, keymap, gutter, GutterMarker, lineNumbers, highlightActiveLine, highlightActiveLineGutter, drawSelection },
  { EditorState, RangeSet, StateField, StateEffect, EditorSelection, Compartment, ChangeSet, Transaction },
  { defaultKeymap, history, historyKeymap, indentWithTab, indentMore, indentLess, undo, redo, deleteLine, selectAll, cursorDocStart, cursorDocEnd },
  { HighlightStyle, syntaxHighlighting, bracketMatching, foldGutter, foldKeymap },
  { closeBrackets, closeBracketsKeymap, startCompletion },
  { searchKeymap, highlightSelectionMatches, openSearchPanel, gotoLine },
  { tags },
] = await Promise.all([
  loadMod("cm-view.js", "@codemirror/view@6"),
  loadMod("cm-state.js", "@codemirror/state@6"),
  loadMod("cm-commands.js", "@codemirror/commands@6"),
  loadMod("cm-language.js", "@codemirror/language@6"),
  loadMod("cm-autocomplete.js", "@codemirror/autocomplete@6"),
  loadMod("cm-search.js", "@codemirror/search@6"),
  loadMod("lezer-highlight.js", "@lezer/highlight@1"),
]);

// Keep the same diagnostics in the gutter and log, even when the log is closed.
const refreshWarnings=StateEffect.define();
let warningProject,warningFiles=new Map(),activeWarning;
function updateWarnings(found){
  const files=new Map();
  for(const {kind,file,line,text} of found){
    if(kind!=='warning'||!file||!line)continue;
    if(!files.has(file))files.set(file,new Map());
    const lines=files.get(file);
    lines.set(line,lines.has(line)?lines.get(line)+'\n'+text:text);
  }
  const previous=warningFiles;
  warningProject=S.projectName;
  warningFiles=files;
  for(const [path,{view}] of S.editors){
    const before=previous.get(path),after=files.get(path);
    if(before?.size===after?.size&&(!after||[...after].every(([n,text])=>before.get(n)===text)))continue;
    view.dispatch({effects:refreshWarnings.of(null)});
  }
}

class CompileWarning extends GutterMarker{
  constructor(path,text){super();this.path=path;this.text=text}
  eq(other){return this.path===other.path&&this.text===other.text}
  toDOM(view){
    const marker=document.createElement('button');
    marker.type='button';
    marker.className='compile-warning-marker';
    marker.setAttribute('aria-label',this.text);
    marker.innerHTML='<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M6 1 11.5 11H.5Z" fill="#ffefcb" stroke="#e78b00" stroke-linejoin="round"/><path d="M6 4.1v3.1M6 8.6v.6" stroke="#cf7400" stroke-width="1.3"/></svg>';
    marker.onmouseenter=marker.onclick=marker.onfocus=()=>showWarning(view,marker,this.path,this.text);
    marker.onmousedown=e=>e.stopPropagation();
    return marker;
  }
  destroy(marker){if(activeWarning?.marker===marker)activeWarning.close()}
}

function warningGutter(path){
  function markers(state){
    const ranges=[];
    if(warningProject===S.projectName){
      for(const [n,text] of warningFiles.get(path)||[]){
        if(n<=state.doc.lines)ranges.push(new CompileWarning(path,text).range(state.doc.line(n).from));
      }
    }
    return RangeSet.of(ranges,true);
  }
  const field=StateField.define({
    create:markers,
    update(value,tr){
      if(tr.effects.some(e=>e.is(refreshWarnings)))return markers(tr.state);
      return value.map(tr.changes);
    }
  });
  return [field,gutter({class:'cm-compileWarnings',markers:view=>view.state.field(field)})];
}

function showWarning(view,marker,path,text){
  if(activeWarning?.marker===marker)return activeWarning.keep();
  activeWarning?.close();
  const tr=(en,cn)=>currentLang==='zh'?cn:en;
  const tip=document.createElement('div');
  tip.className='compile-warning-tip';
  tip.classList.toggle('dark',editorThemes[currentHighlightSchema]?.dark);
  tip.textContent=text;
  if(accountRoot.workspace){
    const fix=document.createElement('button');
    fix.type='button';
    fix.innerHTML='<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M6 3Q7 8 12 9Q7 10 6 15Q5 10 0 9Q5 8 6 3M12 0Q12.5 3 16 4Q12.5 5 12 8Q11 5 8 4Q11 3 12 0"/></svg>';
    fix.append(tr('Suggest fix','建议修复'));
    fix.onclick=()=>{
      close();
      switchSidebarTab('assistant');
      modelAssistant(team,S,tr,tr('Suggest a fix for this LaTeX warning','请为这条 LaTeX 警告提供修复建议')+'\n'+path+'\n'+text);
    };
    tip.append(fix);
    marker.onkeydown=e=>{if(e.key==='Tab'&&!e.shiftKey){e.preventDefault();fix.focus()}};
  }
  view.dom.append(tip);
  const bounds=view.dom.getBoundingClientRect(),anchor=marker.getBoundingClientRect();
  const below=anchor.bottom-bounds.top;
  tip.style.top=(below+tip.offsetHeight<=bounds.height?below:Math.max(0,anchor.top-bounds.top-tip.offsetHeight))+'px';
  const controller=new AbortController(),opts={signal:controller.signal,capture:true};
  let timer;
  function keep(){clearTimeout(timer)}
  function close(){
    keep();
    controller.abort();
    marker.onkeydown=marker.onmouseleave=null;
    tip.remove();
    activeWarning=null;
  }
  activeWarning={marker,keep,close};
  marker.onmouseleave=tip.onmouseleave=()=>{keep();timer=setTimeout(close,250)};
  tip.onmouseenter=tip.onfocusin=keep;
  function outside(e){if(!marker.contains(e.target)&&!tip.contains(e.target))close()}
  document.addEventListener('pointerdown',outside,opts);
  document.addEventListener('focusin',outside,opts);
  document.addEventListener('keydown',e=>{if(e.key==='Escape')close()},opts);
  view.scrollDOM.addEventListener('scroll',close,opts);
  window.addEventListener('resize',close,opts);
}

// Show common formatting on inactive lines. All edits remain TeX source.
let viewing=false;
const viewModeSlot=new Compartment();
function viewModeExtension(){
  return viewing?[EditorView.contentAttributes.of({tabindex:"0"}),EditorState.readOnly.of(true),EditorView.editable.of(false),EditorState.transactionFilter.of(tr=>tr.docChanged?[]:tr)]:[];
}
const preferenceSlot=new Compartment();
let keyMode=[],keyModeName='none';
async function loadKeys(mode){
  const ext=mode==='vim'?(await import('./keymaps/vim.js')).vim():mode==='emacs'?(await import('./keymaps/emacs.js')).emacs():[];
  keyMode=ext;keyModeName=mode;
}
try{await loadKeys(localStorage.getItem('desk-keymap'))}catch{keyModeName='none'}
const prefEnabled=key=>(localStorage.getItem('desk-'+key) ?? (['invert','preview-tabs','ai-space'].includes(key)?'0':'1'))!=='0';
function editorOptions(path){
  const language=localStorage.getItem('desk-spell')||'en-US';
  const extensions=[
    keyMode,
    EditorView.contentAttributes.of({spellcheck:String(language!=='off'),...(language==='off'?{}:{lang:language})}),
    latexCompletions(S,prefEnabled('complete'),path)
  ];
  if(/\.tex$/i.test(path))extensions.push(team.tracks.writing(ViewPlugin));
  if(prefEnabled('brackets'))extensions.push(closeBrackets(),latexAutoCloseEnv());
  if(prefEnabled('check')&&/\.tex$/i.test(path)){
    extensions.push(EditorView.decorations.compute(['doc'],state=>{
      const braces=[],env=[],warnings=[];
      const warn=([from,to])=>warnings.push(Decoration.mark({class:'syntax-warn',attributes:{title:currentLang==='zh'?'括号或环境未配对':'Unmatched brace or environment'}}).range(from,to));
      const tokens=/\\begin\{(verbatim\*?|lstlisting|minted)\}[\s\S]*?\\end\{\1\}|%[^\n]*|\\verb\*?([^\s])([^\n]*?)\2|\\(begin|end)\{([^{}\n]+)\}|\\.|[{}]/g;
      for(const m of state.doc.toString().matchAll(tokens)){
        const range=[m.index,m.index+m[0].length,m[5]];
        if(m[4]==='begin')env.push(range);
        else if(m[4]==='end'){if(env.at(-1)?.[2]===m[5])env.pop();else warn(range)}
        else if(m[0]==='{')braces.push(range);
        else if(m[0]==='}'&&!braces.pop())warn(range);
      }
      [...braces,...env].forEach(warn);
      return Decoration.set(warnings,true);
    }));
  }
  return extensions;
}
function refreshEditorOptions(){
  const status=document.getElementById('writing-status');
  if(status){status.dataset.off=String(!prefEnabled('writing'));team.tracks.writingStatus()}
  for(const [path,{view}] of S.editors)view.dispatch({effects:preferenceSlot.reconfigure(editorOptions(path))});
}
const proseSlot = new Compartment();
let proseOn = false;
function proseExtension() {
  if (!proseOn) return [];
  return [EditorView.editorAttributes.of({class:"prose"}),
    EditorView.decorations.compute(["doc","selection"],state=>{
      const ranges=[];
      const pattern=/\\(section|subsection|subsubsection|paragraph|subparagraph|textbf|textit|emph|underline|texttt|textsc|title|cite|citet|citep|autocite|parencite)\*?\{([^{}%\n]+)\}/g;
      for(const m of state.doc.toString().matchAll(pattern)){
        const from=m.index, end=from+m[0].length;
        const line=state.doc.lineAt(from);
        if (line.text.trimStart().startsWith("%") || state.selection.ranges.some(r=>r.from<=line.to && r.to>=line.from)) continue;
        const start=end-1-m[2].length;
        ranges.push(Decoration.replace({}).range(from,start),
          Decoration.mark({class:"tex-"+(m[1].includes("cite")?"citation":m[1])}).range(start,end-1),
          Decoration.replace({}).range(end-1,end));
      }
      return Decoration.set(ranges,true);
    })];
}
const highlightCompartment = new Compartment();
const editorStyles=new Map();
function highlightExtension(){
  const name=currentHighlightSchema;
  if(!editorStyles.has(name)){
    const {highlightStyle,dark}=editorThemes[name];
    const rules=[];
    const aliases={
      keyword:[tags.processingInstruction,tags.macroName],
      string:[tags.special(tags.string)],
      function:[tags.function(tags.variableName),tags.function(tags.propertyName)],
      class:[tags.className]
    };
    for(const [selector,style] of Object.entries(highlightStyle)){
      const key=selector.slice(5);
      const tokens=[tags[key],...(aliases[key]||[])].filter(tag=>tag&&typeof tag!=='function');
      if(tokens.length)rules.push({tag:tokens,...style});
    }
    editorStyles.set(name,[EditorView.theme({},{dark}),syntaxHighlighting(HighlightStyle.define(rules))]);
  }
  return editorStyles.get(name);
}
// ── Auto-pair \begin{env} → \end{env} on Enter ──
function latexAutoCloseEnv() {
  return keymap.of([{
    key: "Enter",
    run(view) {
      const { state } = view;
      const { head } = state.selection.main;
      const line = state.doc.lineAt(head);
      const before = state.doc.sliceString(line.from, head);
      const match = before.match(/\\begin\{([^}]+)\}$/);
      if (!match) return false;
      const env = match[1];
      // Determine indentation of the current line
      const lineIndent = before.match(/^(\s*)/)[1];
      const inner = lineIndent + "  ";
      const insert = "\n" + inner + "\n" + lineIndent + "\\end{" + env + "}";
      // Place cursor on the middle (indented) line
      const cursorPos = head + 1 + inner.length;
      view.dispatch({
        changes: { from: head, insert },
        selection: { anchor: cursorPos },
        scrollIntoView: true,
      });
      return true;
    },
  }]);
}

// ── Language extensions (loaded on demand) ──
// LaTeX build artifact extensions. Mirrors backend git_ops.ARTIFACT_EXTENSIONS
// so the file tree, git selection, and commit guard agree on one definition.
// `.pdf` is deliberately absent: figure PDFs are sources (#125).
const ARTIFACT_EXTS = new Set([
  ".aux", ".bbl", ".bcf", ".blg", ".fdb_latexmk", ".fls", ".log", ".out",
  ".run.xml", ".synctex.gz", ".toc", ".lof", ".lot", ".nav", ".snm", ".vrb",
  ".xdv",
]);
const COMPOUND_ARTIFACT_SUFFIXES = [".synctex.gz", ".run.xml"];

function isArtifact(name) {
  const lower = String(name || "").toLowerCase();
  if (COMPOUND_ARTIFACT_SUFFIXES.some((suffix) => lower.endsWith(suffix))) return true;
  const dot = lower.lastIndexOf(".");
  return dot >= 0 && ARTIFACT_EXTS.has(lower.slice(dot));
}

/** Count artifact files in a file-tree node list. */
function countArtifacts(nodes) {
  let total = 0;
  const walk = (list) => {
    for (const node of list || []) {
      if (node.type === "file") {
        if (isArtifact(node.name)) total += 1;
      } else if (node.children) {
        walk(node.children);
      }
    }
  };
  walk(nodes);
  return total;
}

const LANG_MAP = {
  ".tex": { mod: "cm-lang-latex.js", cdn: "codemirror-lang-latex", fn: "latexLanguage" },
  ".bib": { mod: "cm-lang-latex.js", cdn: "codemirror-lang-latex", fn: "latexLanguage" },
  ".sty": { mod: "cm-lang-latex.js", cdn: "codemirror-lang-latex", fn: "latexLanguage" },
  ".cls": { mod: "cm-lang-latex.js", cdn: "codemirror-lang-latex", fn: "latexLanguage" },
  ".dtx": { mod: "cm-lang-latex.js", cdn: "codemirror-lang-latex", fn: "latexLanguage" },
  ".md":  { mod: "cm-lang-markdown.js", cdn: "@codemirror/lang-markdown@6", fn: "markdown" },
  ".markdown": { mod: "cm-lang-markdown.js", cdn: "@codemirror/lang-markdown@6", fn: "markdown" },
  ".mmd": { mod: "cm-lang-markdown.js", cdn: "@codemirror/lang-markdown@6", fn: "markdown" },
  ".mermaid": { mod: "cm-lang-markdown.js", cdn: "@codemirror/lang-markdown@6", fn: "markdown" },
  ".py":  { mod: "cm-lang-python.js", cdn: "@codemirror/lang-python@6", fn: "python" },
  ".pyw": { mod: "cm-lang-python.js", cdn: "@codemirror/lang-python@6", fn: "python" },
  ".js":  { mod: "cm-lang-javascript.js", cdn: "@codemirror/lang-javascript@6", fn: "javascript" },
  ".mjs": { mod: "cm-lang-javascript.js", cdn: "@codemirror/lang-javascript@6", fn: "javascript" },
  ".jsx": { mod: "cm-lang-javascript.js", cdn: "@codemirror/lang-javascript@6", fn: "javascript" },
  ".ts":  { mod: "cm-lang-javascript.js", cdn: "@codemirror/lang-javascript@6", fn: "javascript" },
  ".tsx": { mod: "cm-lang-javascript.js", cdn: "@codemirror/lang-javascript@6", fn: "javascript" },
  ".json": { mod: "cm-lang-json.js", cdn: "@codemirror/lang-json@6", fn: "json" },
  ".jsonc": { mod: "cm-lang-json.js", cdn: "@codemirror/lang-json@6", fn: "json" },
  ".css": { mod: "cm-lang-css.js", cdn: "@codemirror/lang-css@6", fn: "css" },
  ".scss": { mod: "cm-lang-css.js", cdn: "@codemirror/lang-css@6", fn: "css" },
  ".less": { mod: "cm-lang-css.js", cdn: "@codemirror/lang-css@6", fn: "css" },
  ".html": { mod: "cm-lang-html.js", cdn: "@codemirror/lang-html@6", fn: "html" },
  ".htm": { mod: "cm-lang-html.js", cdn: "@codemirror/lang-html@6", fn: "html" },
  ".xml": { mod: "cm-lang-html.js", cdn: "@codemirror/lang-html@6", fn: "html" },
  ".svg": { mod: "cm-lang-html.js", cdn: "@codemirror/lang-html@6", fn: "html" },
  ".yaml": { mod: "cm-lang-yaml.js", cdn: "@codemirror/lang-yaml@6", fn: "yaml" },
  ".yml": { mod: "cm-lang-yaml.js", cdn: "@codemirror/lang-yaml@6", fn: "yaml" },
  ".toml": { mod: "cm-lang-json.js", cdn: "@codemirror/lang-json@6", fn: "json" },
  ".ini": { mod: "cm-lang-yaml.js", cdn: "@codemirror/lang-yaml@6", fn: "yaml" },
  ".cfg": { mod: "cm-lang-yaml.js", cdn: "@codemirror/lang-yaml@6", fn: "yaml" },
  ".conf": { mod: "cm-lang-yaml.js", cdn: "@codemirror/lang-yaml@6", fn: "yaml" },
};
// Filename-based language mappings (no extension)
const LANG_NAME_MAP = {
  "Makefile": { mod: "cm-lang-python.js", cdn: "@codemirror/lang-python@6", fn: "python" },
  "Dockerfile": { mod: "cm-lang-yaml.js", cdn: "@codemirror/lang-yaml@6", fn: "yaml" },
  ".gitignore": { mod: "cm-lang-yaml.js", cdn: "@codemirror/lang-yaml@6", fn: "yaml" },
  ".dockerignore": { mod: "cm-lang-yaml.js", cdn: "@codemirror/lang-yaml@6", fn: "yaml" },
};
const _langCache = {};
async function getLangExtension(filePath) {
  const fileName = filePath.split("/").pop();
  const ext = filePath.includes(".") ? "." + filePath.split(".").pop().toLowerCase() : "";
  const spec = LANG_MAP[ext] || LANG_NAME_MAP[fileName];
  if (!spec) return null;
  const key = spec.mod;
  if (!_langCache[key]) {
    try { _langCache[key] = await loadMod(spec.mod, spec.cdn); }
    catch { _langCache[key] = null; }
  }
  const mod = _langCache[key];
  const extension = mod?.[spec.fn];
  return typeof extension === "function" ? extension() : extension || null;
}

// ══════════════════════════════════════════
// Application State
// ══════════════════════════════════════════
const S = {
  mode: "single",
  projectName: null,
  files: [],
  fileTree: [],
  modified: new Set(),
  // Multi-tab state. `tabs` is the open-tab order; `activeTab` is the path
  // currently in the editor. `editors` maps path -> { view, mtime } so each
  // tab keeps its own CodeMirror instance (preserves undo + scroll on switch).
  tabs: [],
  activeTab: null,
  editors: new Map(),
  compiling: false,
  compileId: null,
  pulling: false,
  mainFile: "main.tex",
  autoCompile: false,
  autoCompileTimer: null,
  pdfDoc: null,
  pdfUrl: null,
  pdfZoom: 1.0,
  pdfRenderHD: true,
  pdfTextPages: null,
  pdfSearchMatches: [],
  pdfSearchIndex: -1,
  // "pdf" renders the PDF viewer; "image" shows a raster preview. Guards the
  // mobile pane from re-rendering a stale PDF over an image preview.
  pdfPreview: "pdf",
  pdfRenderGen: 0,
  showArtifacts: localStorage.getItem("tinyleaf-show-artifacts") === "1",
  artifactCount: 0,
  projectSort: localStorage.getItem("tinyleaf-project-sort") || "last_opened",
  compileStartedAt: 0,
  autoSaveTimers: new Map(),
  autoSaveInterval: 2000,
  useDocker: true,
  dockerImage: "oaklight/texlive:alpine-science-cn",
  projectSymbols: { labels: [], citations: [] },
};

// Back-compat aliases so the older single-file call sites keep working
// without churn. `currentFile` and `editorView` now route through the
// per-tab state. `fileMtime` reads/writes the mtime on the active tab's
// editor record.
Object.defineProperty(S, "currentFile", {
  get() { return S.activeTab; },
  set(v) { S.activeTab = v; },
});
Object.defineProperty(S, "editorView", {
  get() {
    const entry = S.activeTab ? S.editors.get(S.activeTab) : null;
    return entry ? entry.view : null;
  },
  // Legacy setter: null clears the active tab's view; otherwise no-op
  // (new views are created via openFile's tab logic).
  set(v) {
    if (v === null && S.activeTab) {
      const entry = S.editors.get(S.activeTab);
      if (entry && entry.view) entry.view.destroy();
      S.editors.delete(S.activeTab);
    }
  },
});
Object.defineProperty(S, "fileMtime", {
  get() {
    const entry = S.activeTab ? S.editors.get(S.activeTab) : null;
    return entry ? entry.mtime : 0;
  },
  set(v) {
    if (!S.activeTab) return;
    const entry = S.editors.get(S.activeTab);
    if (entry) entry.mtime = v;
  },
});

// ── API ──
async function api(method, path, body = null, signal) {
  const opts = { method, headers: {}, signal };
  if (body !== null) {
    opts.headers["Content-Type"] = "application/json";
    opts.body = JSON.stringify(body);
  }
  const resp = await workspaceFetch(path, opts);
  const ct = resp.headers.get("content-type") || "";
  if (ct.includes("application/json")) {
    const data = await resp.json();
    if (!resp.ok) {
      const err = new Error(data.error || `HTTP ${resp.status}`);
      err.status = resp.status;
      err.code = data.code;
      err.detail = data.detail;
      err.requestId = data.request_id;
      throw err;
    }
    const stamp=resp.headers.get('X-Paper-Activity');
    if(stamp&&data&&typeof data==='object'){
      const [imported,changed]=stamp.split(',').map(Number);
      data.paperActivity={imported,changed};
    }
    return data;
  }
  if (!resp.ok) {
    const err = new Error(`HTTP ${resp.status}`);
    err.status = resp.status;
    throw err;
  }
  return resp;
}

function enc(s) { return encodeURIComponent(s); }
/**
 * Escape a value for safe interpolation into HTML text or a quoted attribute.
 * Escapes & < > " ' so a name containing quotes cannot break out of an
 * attribute or close an element. Use this for every dynamic value that goes
 * through innerHTML; prefer setting textContent or element.value where possible.
 */
function escapeHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Append an <option> to a select or optgroup.
 * @returns {HTMLOptionElement} the created option
 */
function addOption(parent, value, label) {
  const opt = document.createElement("option");
  opt.value = value;
  opt.textContent = label;
  parent.appendChild(opt);
  return opt;
}

/**
 * Create a .git-dialog overlay. Escape and a backdrop click close it.
 * The caller fills `dialog` with content and wires its buttons.
 * `onClose` runs once when the dialog closes for any reason (including an
 * explicit close()).
 * @returns {{dialog: HTMLElement, close: () => void}}
 */
function openDialog(onClose) {
  const overlay = document.createElement("div");
  overlay.className = "git-dialog-overlay";
  const dialog = document.createElement("div");
  dialog.className = "git-dialog";
  dialog.setAttribute("role", "dialog");
  dialog.setAttribute("aria-modal", "true");
  overlay.appendChild(dialog);
  document.body.appendChild(overlay);

  let closed = false;
  function close() {
    if (closed) return;
    closed = true;
    overlay.remove();
    document.removeEventListener("keydown", onKey);
    if (onClose) onClose();
  }
  function onKey(e) {
    if (e.key === "Escape") close();
  }
  document.addEventListener("keydown", onKey);
  overlay.onclick = (e) => { if (e.target === overlay) close(); };
  return { dialog, close };
}

// ══════════════════════════════════════════
// Responsive toolbar, mobile panes, a11y
// ══════════════════════════════════════════
const MOBILE_QUERY = window.matchMedia("(max-width: 900px)");

/** Collapse/expand the settings rows that only apply when Docker is on. */
function syncDockerRows() {
  const on = !!S.useDocker;
  ["docker-image-row", "debian-toggle-row", "registry-mirror-row"].forEach((id) => {
    document.getElementById(id)?.classList.toggle("collapsed", !on);
  });
}

/** Close every toolbar overflow menu and reset its trigger. */
function closeOverflowMenus() {
  document.querySelectorAll(".overflow-menu").forEach((menu) => { menu.hidden = true; });
  document.querySelectorAll(".toolbar-more-btn, .project-more-btn").forEach((btn) => {
    btn.setAttribute("aria-expanded", "false");
  });
}

function toggleOverflowMenu(menu, button) {
  const willOpen = menu.hidden;
  closeOverflowMenus();
  if (willOpen) {
    menu.hidden = false;
    button.setAttribute("aria-expanded", "true");
  }
}

/**
 * Move secondary toolbar controls into an overflow menu on narrow screens.
 * Nodes are relocated (not cloned), so their existing listeners and state
 * survive. On desktop they are put back in their original order.
 */
function setupResponsiveToolbar() {
  const toolbarMenu = document.getElementById("toolbar-more-menu");
  const projectMenu = document.getElementById("project-more-menu");
  const toolbarMore = document.getElementById("btn-toolbar-more");
  const projectMore = document.getElementById("btn-project-more");
  const projectToolbar = document.getElementById("toolbar-project");
  const projectListToolbar = document.querySelector(".project-toolbar");
  const compileBtn = document.getElementById("btn-compile");
  const newProject = document.getElementById("btn-new-project");

  const toolbarItems = [
    document.getElementById("engine-select"),
    document.getElementById("auto-compile-label"),
    document.getElementById("btn-clean"),
    document.getElementById("btn-export-zip"),
    document.getElementById("btn-save"),
  ].filter(Boolean);
  const projectItems = [
    document.getElementById("project-sort"),
    document.getElementById("btn-open-folder"),
    document.getElementById("btn-view-grid"),
    document.getElementById("btn-view-list"),
  ].filter(Boolean);

  function placeMobile() {
    toolbarMenu.replaceChildren(...toolbarItems);
    projectMenu.replaceChildren(...projectItems);
    closeOverflowMenus();
  }

  function placeDesktop() {
    toolbarMenu.replaceChildren();
    projectMenu.replaceChildren();
    // Restore: main file, engine, auto, compile, clean, export, separator, save.
    projectToolbar.insertBefore(toolbarItems[0], compileBtn);
    projectToolbar.insertBefore(toolbarItems[1], compileBtn);
    compileBtn.after(toolbarItems[2]);
    toolbarItems[2].after(toolbarItems[3]);
    projectToolbar.appendChild(toolbarItems[4]);
    // Restore project toolbar: search, sort, open folder, new project,
    // grid, list. Insert open-folder first so sort can sit before it.
    projectListToolbar.insertBefore(projectItems[1], newProject);
    projectListToolbar.insertBefore(projectItems[0], projectItems[1]);
    projectMore.before(projectItems[2]);
    projectMore.before(projectItems[3]);
    closeOverflowMenus();
  }

  function applyLayout() {
    if (MOBILE_QUERY.matches) {
      leaveDesk();
      document.getElementById('settings-popup').classList.remove('appearance-open');
      renderHighlightOptions();
      placeMobile();
    } else {
      placeDesktop();
      if (S.mode === "single") enterDesk();
    }
  }

  toolbarMore.onclick = (e) => {
    e.stopPropagation();
    toggleOverflowMenu(toolbarMenu, toolbarMore);
  };
  projectMore.onclick = (e) => {
    e.stopPropagation();
    toggleOverflowMenu(projectMenu, projectMore);
  };

  [toolbarMenu, projectMenu].forEach((menu) => {
    menu.addEventListener("click", (e) => {
      if (e.target.closest("button")) closeOverflowMenus();
    });
  });
  document.addEventListener("click", (e) => {
    if (e.target.closest(".overflow-menu") || e.target === toolbarMore || e.target === projectMore) return;
    closeOverflowMenus();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeOverflowMenus();
  });

  MOBILE_QUERY.addEventListener?.("change", applyLayout);
  applyLayout();
}

/** Initialise the Files / Editor / PDF single-pane switch used on mobile. */
function setupMobilePanes() {
  const switchEl = document.getElementById("mobile-pane-switch");
  if (!switchEl) return;
  S.mobilePane = localStorage.getItem("tinyleaf-mobile-pane") || "files";
  switchEl.querySelectorAll("[data-pane]").forEach((btn) => {
    btn.onclick = () => setMobilePane(btn.dataset.pane);
  });
  MOBILE_QUERY.addEventListener?.("change", () => {
    if (MOBILE_QUERY.matches) setMobilePane(S.mobilePane || "files", true);
    else clearMobilePane();
  });
  if (MOBILE_QUERY.matches) setMobilePane(S.mobilePane, true);
}

/**
 * Switch the single visible mobile pane.
 *
 * A tap on the already-active pane is a no-op: re-rendering would reset the
 * PDF scroll position and page number. When the PDF pane becomes visible and
 * a re-render is needed, the saved scroll offset is restored afterwards.
 *
 * @param {"files"|"editor"|"pdf"} pane
 * @param {boolean} skipPersist  Do not write the choice to localStorage.
 * @param {boolean} render  False defers PDF rendering to the caller.
 */
function setMobilePane(pane, skipPersist = false, render = true) {
  const view = document.getElementById("editor-view");
  const targetClass = "mobile-pane-" + pane;
  if (view.classList.contains(targetClass)) return;

  S.mobilePane = pane;
  if (!skipPersist) localStorage.setItem("tinyleaf-mobile-pane", pane);
  view.classList.remove("mobile-pane-files", "mobile-pane-editor", "mobile-pane-pdf");
  view.classList.add(targetClass);
  document.querySelectorAll("#mobile-pane-switch [data-pane]").forEach((btn) => {
    const on = btn.dataset.pane === pane;
    btn.classList.toggle("active", on);
    btn.setAttribute("aria-selected", on ? "true" : "false");
  });
  if (pane === "pdf" && render && S.pdfDoc && S.pdfPreview === "pdf") {
    requestAnimationFrame(() => requestAnimationFrame(() => renderPDF()));
  }
}

function clearMobilePane() {
  document.getElementById("editor-view")
    .classList.remove("mobile-pane-files", "mobile-pane-editor", "mobile-pane-pdf");
}

/** Make the wordmark behave like a labelled, keyboard-operable button. */
function setupHomeButton() {
  const home = document.getElementById("btn-home");
  if (!home) return;
  home.append(document.createElement("i"));
  home.setAttribute("role", "button");
  home.setAttribute("tabindex", "0");
  home.setAttribute("aria-label", t("projects"));
  home.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      home.click();
    }
  });
}

function setStatus(msg, level = "info") {
  const el = document.getElementById("status-left");
  el.textContent = msg;
  el.style.color = level === "error" ? "var(--red)" : level === "warning" ? "var(--orange)" : level === "success" ? "var(--green)" : "";
}

// ══════════════════════════════════════════
// Init
// ══════════════════════════════════════════
import {projectDashboard} from './dashboard.js?v=import26';
import {referencesPanel,importRecords} from './references-panel.js?v=bib20';
import {configureEdits} from './ai-apply.js?v=syncblank1';
import {modelAssistant,proofModel,refreshProofreading} from './model-assistant.js?v=draft5';
import {invalidateAttachments} from './ai-context.js?v=scope15';
import {selectionTools,moveCommentDraft} from './review-panel.js?v=review28';
import {collaboration} from './team.js?v=review31';
import {codeExtensions,catalog,extensionKey} from './code-extensions.js?v=chats26';
import {sharedProviders} from './web-provider.js?v=terminal5';
import {githubUpload} from './github-upload.js?v=saveguard8';
const team=collaboration({api,S,paperChanged,paperPreview,Decoration,WidgetType,StateField,StateEffect,openFile,openFileAtLine,loadPDF,refreshFiles,scheduleBuild,ChangeSet,Transaction,EditorState,EditorView,Compartment,language:()=>currentLang,toast:showToast,
 render:()=>{renderTabs();renderFileTree()},save:saveDirtyTabs});

const dashboard=projectDashboard({
  team,api,language:()=>currentLang,current:()=>S.projectName,theme:()=>currentTheme,setTheme,setLang,
  save:async()=>{
    await saveDirtyTabs(false);
    persistTabs();
  },
  resume:()=>{S.editorView?.requestMeasure();S.editorView?.focus()}
});
function loadProgress(percent) {
  document.getElementById('loading-overlay')?.style.setProperty('--progress',percent+'%');
}

let defaultDocker,defaultImage;
async function init() {
  loadProgress(40);
  initThemeSelect();

  setTheme(currentTheme,false);
  setLang(currentLang);
  loadProgress(60);

  let info;
  try {
    info = await api("GET", "/api/mode");
  } catch (err) {
    if (err.status === 401) {
      // A token is configured and this browser has no session cookie yet.
      // The prompt posts the token once; nothing is stored client-side.
      showAuthPrompt();
      return;
    }
    const overlay = document.getElementById("loading-overlay");
    if (overlay) overlay.textContent = `${t("load_error")}: ${err.message}`;
    throw err;
  }
  loadProgress(80);
  S.mode = info.mode;
  syncHomeButton();
  S.useDocker = defaultDocker = info.docker;
  S.dockerImage = defaultImage = info.image || "oaklight/texlive:alpine-science-cn";

  // Always load docker images list and sync toggle
  document.getElementById("docker-toggle").checked = S.useDocker;
  syncDockerRows();

  // Load global settings (show_debian, etc.)
  try {
    const globalSettings = await api("GET", "/api/settings");
    S._globalSettings = globalSettings;
    document.getElementById("show-debian-toggle").checked = !!globalSettings.show_debian;
    const mirrorInput = document.getElementById("registry-mirror-input");
    if (Object.prototype.hasOwnProperty.call(globalSettings, "registry_mirror")) {
      // Respect an explicit value, including an explicit "".
      mirrorInput.value = globalSettings.registry_mirror || "";
    } else {
      // Fresh install: prefill a suggestion, but never save it automatically.
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
      const isCN = tz.startsWith("Asia/Shanghai") || tz.startsWith("Asia/Chongqing")
        || tz.startsWith("Asia/Harbin") || tz.startsWith("Asia/Urumqi")
        || navigator.language?.startsWith("zh");
      if (isCN) mirrorInput.value = "docker.1ms.run";
    }
  } catch {}
  await loadDockerImages();

  let joinedProject;
  if(accountRoot.workspace&&location.hash.startsWith('#share=')){
    const token=location.hash.slice(7);
    try{
      const joined=await api('POST','/account/teams/join',{token});
      joinedProject=joined.name;
      window.history.replaceState(null,'','/');
    }catch{
      window.history.replaceState(null,'','/#projects');
      alert(currentLang==='zh'?'分享链接已失效或暂时无法访问。':'Sharing link expired or unavailable.');
    }
  }
  const deepLink = parseDeepLink(location.hash);
  if (S.mode === "multi") {
    const lastProject = localStorage.getItem("tinyleaf-project");
    const projects = await api("GET", "/api/projects");
    const names = projects.map(p => p.name);
    if (deepLink) {
      await applyDeepLink(deepLink, names);
    } else if (lastProject && names.includes(lastProject)) {
      await openProject(lastProject);
    } else {
      showProjectList();
    }
  } else {

    const projects = await api("GET", "/api/projects");
    S.primaryProject=projects[0]?.name;
    const params=new URLSearchParams(location.search);
    const route=location.pathname.match(/^\/project\/([a-f0-9]{24})\/?$/);
    let requested=joinedProject||params.get('project')||deepLink?.project;
    if(accountRoot.workspace&&location.hash!=='#projects'&&(route||requested)){
      const [rooms]=await Promise.all([team.list(),dashboard.refreshUrls()]);
      projects.push(...rooms);
      if(route)requested=dashboard.projectById(route[1]);
    }
    if(location.hash==='#projects'||!projects.length||(accountRoot.workspace&&!requested)||
       (requested&&!projects.some(p=>p.name===requested))){
      window.history.replaceState(null,'','/#projects');
      dashboard.show();
    }else{
      const name=requested||projects[0].name;
      const saved=window.history.state?.source;
      const position=deepLink||saved;
      const failedTabs=await openProject(name);
      if(position && !failedTabs?.includes(position.file) && (position.project===name||position.project===route?.[1]) &&
         S.files.includes(position.file)){
        await openFileAtLine(position.file,Math.max(1,position.line||1));
      }
      if(team.room()&&params.get('invite'))team.share(params.get('invite')==='access');
    }
  }

  setupKeybindings();
  translateDesk();
  setupSettingsPopup();
  setupResponsiveToolbar();
  setupMobilePanes();
  setupHomeButton();
  if (S.mode==="single") {
    const logo=document.getElementById("btn-home");
    logo.removeAttribute("title");
  }
  setupFileSearch();
  setupUpload();
  setupLogClickHandler();
  setupQuickOpen();
  loadApiInfo();
  startFileWatcher();
  setStatus(t("ready"));
  if (S._deepLinkNotice) {
    // Keep the deep-link failure message visible after the "Ready" status.
    setStatus(S._deepLinkNotice, "warning");
    S._deepLinkNotice = null;
  }

  loadProgress(100);
  // Reveal UI
  S._ready = true;
  document.getElementById("app").classList.add("ready");
  const overlay = document.getElementById("loading-overlay");
  requestAnimationFrame(() => overlay.classList.add("hidden"));
  setTimeout(() => overlay.remove(), 300);
}

// ── Settings popup (centered modal) ──
function setupSettingsPopup() {
  const btn = document.getElementById("btn-settings");
  const popup = document.getElementById("settings-popup");
  const compact=popup.querySelector('.settings-popup-panel');
  if(accountRoot.workspace){
    const account=document.createElement('a');
    account.href='/user/settings';account.target='_blank';account.rel='noopener';
    account.className='compact-account';
    account.textContent=currentLang==='zh'?'账户设置 ↗':'Account settings ↗';
    compact.append(account);
  }

  btn.onclick = (e) => {
    e.stopPropagation();
    popup.classList.toggle("open");
    closeContextMenu();
    if (popup.classList.contains("open")) loadApiInfo();
  };

  document.getElementById("btn-settings-close").onclick = () => {
    popup.classList.remove("open");
    btn.focus();
  };

  document.getElementById("btn-shortcuts").onclick = (e) => {
    e.stopPropagation();
    showShortcutsPopup();
  };

  document.getElementById("btn-wordcount").onclick = (e) => {
    e.stopPropagation();
    showWordCount();
  };

  document.getElementById("lang-select").onchange = (e) => setLang(e.target.value);

  // Font size
  const savedFontSize = localStorage.getItem("tinyleaf-fontsize") || "12";
  document.getElementById("fontsize-select").value = savedFontSize;
  document.getElementById("fontsize-select").onchange = (e) => {
    const size = e.target.value;
    localStorage.setItem("tinyleaf-fontsize", size);
    document.querySelector("#editor-container").style.fontSize = size + "px";
  };
  document.querySelector("#editor-container").style.fontSize = savedFontSize + "px";

  // Auto save interval
  const savedAutoSave = localStorage.getItem("tinyleaf-autosave") || "1000";
  document.getElementById("autosave-select").value = savedAutoSave;
  S.autoSaveInterval = parseInt(savedAutoSave, 10);
  document.getElementById("autosave-select").onchange = (e) => {
    const val = e.target.value;
    localStorage.setItem("tinyleaf-autosave", val);
    S.autoSaveInterval = parseInt(val, 10);
  };

  document.getElementById("docker-toggle").onchange = (e) => {
    const previous=S.useDocker;
    S.useDocker=e.target.checked;
    syncDockerRows();
    if(S.projectName)savePreference('use_docker',S.useDocker,previous,value=>{
      S.useDocker=e.target.checked=value;
      syncDockerRows();
    });
  };

  document.getElementById("docker-image-select").onchange = (e) => {
    const previous=S.dockerImage;
    S.dockerImage=e.target.value;
    if(S.projectName)savePreference('docker_image',S.dockerImage,previous,value=>{
      S.dockerImage=e.target.value=value;
    });
  };

  document.getElementById("show-debian-toggle").onchange = (e) => {
    api("PUT", "/api/settings", { show_debian: e.target.checked });
    loadDockerImages(true);
  };

  // Registry mirror — explicit Apply only. Never auto-save a suggestion.
  document.getElementById("btn-registry-mirror-apply").onclick = async () => {
    const input = document.getElementById("registry-mirror-input");
    const value = input.value.trim();
    try {
      await api("PUT", "/api/settings", { registry_mirror: value });
      if (S._globalSettings) S._globalSettings.registry_mirror = value;
      setStatus(t("saved"), "success");
    } catch (e) {
      setStatus(e.message, "error");
    }
  };

  const pullProgress = document.getElementById("pull-progress");
  let pullTimer = null;
  const renderPullProgress = (st) => {
    if (!st || !st.known) return;
    pullProgress.hidden = false;
    pullProgress.classList.remove("error", "success");
    if (st.done) {
      if (st.success) {
        pullProgress.textContent = t("pull_success");
        pullProgress.classList.add("success");
      } else if (st.message === "Cancelled") {
        pullProgress.textContent = t("pull_cancelled");
      } else {
        pullProgress.textContent = t("pull_failed") + ": " + (st.message || "");
        pullProgress.classList.add("error");
      }
      return;
    }
    const elapsed = Number(st.elapsed || 0).toFixed(1);
    const last = st.lines && st.lines.length ? st.lines[st.lines.length - 1] : "";
    const layers = st.layers_done ? ` \u00b7 ${st.layers_done} layers` : "";
    pullProgress.textContent =
      `${t("pulling_image")} ${elapsed}s${layers}${last ? " \u00b7 " + last : ""}`;
  };

  // Docker pull
  document.getElementById("btn-docker-pull").onclick = async () => {
    const sel = document.getElementById("docker-image-select");
    const image = sel.value;
    if (!image) return;
    const btn = document.getElementById("btn-docker-pull");
    if (S.pulling) {
      // Cancel the running pull
      btn.disabled = true;
      try {
        await api("POST", "/api/docker/cancel-pull", { image: S.pullingImage });
      } catch {}
      btn.disabled = false;
      return;
    }
    S.pulling = true;
    S.pullingImage = image;
    btn.textContent = t("cancel");
    setStatus(t("pulling_image"));
    pullProgress.hidden = false;
    pullProgress.textContent = t("pulling_image");
    pullProgress.classList.remove("error", "success");
    pullTimer = setInterval(async () => {
      try {
        const st = await api(
          "GET",
          `/api/docker/pull/status?image=${encodeURIComponent(image)}`
        );
        renderPullProgress(st);
      } catch {}
    }, 1000);
    try {
      const res = await api("POST", "/api/docker/pull", { image });
      if (res.success) {
        setStatus(t("pull_success"), "success");
      } else if (res.message === "Cancelled") {
        setStatus(t("pull_cancelled"), "warning");
      } else {
        setStatus(t("pull_failed") + ": " + res.message, "error");
      }
      await loadDockerImages();
    } catch (e) {
      setStatus(t("pull_failed") + ": " + e.message, "error");
    } finally {
      if (pullTimer) {
        clearInterval(pullTimer);
        pullTimer = null;
      }
      try {
        renderPullProgress(
          await api("GET", `/api/docker/pull/status?image=${encodeURIComponent(image)}`)
        );
      } catch {}
      S.pulling = false;
      S.pullingImage = null;
      btn.textContent = t("pull");
    }
  };

  // Docker remove
  document.getElementById("btn-docker-rmi").onclick = async () => {
    const sel = document.getElementById("docker-image-select");
    const image = sel.value;
    if (!image) return;
    const name = sel.options[sel.selectedIndex]?.textContent || image;
    if (!await everConfirm(t("confirm_rmi").replace("{name}", image),(currentLang==='zh'?'移除':'Remove'),{danger:true})) return;
    try {
      const res = await api("POST", "/api/docker/rmi", { image });
      if (res.success) {
        setStatus(t("image_removed"), "success");
      } else {
        setStatus(t("remove_failed") + ": " + res.message, "error");
      }
      await loadDockerImages();
    } catch (e) {
      setStatus(t("remove_failed") + ": " + e.message, "error");
    }
  };

  // Vendor JS modules status + update
  checkVendorStatus();
  document.getElementById("btn-update-vendor").onclick = async () => {
    const btn = document.getElementById("btn-update-vendor");
    const status = document.getElementById("vendor-status");
    const proxy = document.getElementById("proxy-input").value.trim();
    btn.disabled = true;
    status.textContent = t("downloading");
    try {
      await api("POST", "/api/vendor/update", { proxy });
      status.textContent = t("vendor_local") + " \u2713";
    } catch (e) {
      status.textContent = "Error: " + e.message;
    } finally {
      btn.disabled = false;
    }
  };
}

async function checkVendorStatus() {
  const el = document.getElementById("vendor-status");
  try {
    const data = await api("GET", "/api/vendor/status");
    // Load saved proxy
    if (data.proxy) document.getElementById("proxy-input").value = data.proxy;
    if (data.ready) {
      const d = data.manifest.updated_at?.slice(0, 10) || "";
      el.textContent = t("vendor_local") + (d ? ` (${d})` : "");
    } else {
      el.textContent = t("vendor_cdn");
    }
  } catch {
    el.textContent = "—";
  }
}

let _allDockerImages = [];

async function loadDockerImages(filterOnly) {
  const sel = document.getElementById("docker-image-select");
  sel.innerHTML = "";
  try {
    if (!filterOnly || !_allDockerImages.length) {
      _allDockerImages = await api("GET", "/api/docker/images");
    }
    const showDebian = document.getElementById("show-debian-toggle")?.checked;
    const images = _allDockerImages.filter(img =>
      showDebian || !img.name.startsWith("debian")
    );

    // Keep an explicitly configured image selectable when it is not a known
    // tag (custom --image) or is hidden by the Debian filter. Only fall back
    // to the first known tag when no image is configured at all.
    const configured = S.dockerImage || "";
    if (configured && !images.some(img => img.tag === configured)) {
      const known = _allDockerImages.some(img => img.tag === configured);
      addOption(sel, configured, known ? configured : `${configured} (custom)`);
    }

    for (const img of images) {
      addOption(sel, img.tag, img.local ? `${img.name} ✓` : img.name);
    }
    if (configured) {
      sel.value = configured;
    } else if (images.length > 0) {
      sel.value = images[0].tag;
      S.dockerImage = images[0].tag;
    }
  } catch {
    addOption(sel, S.dockerImage, S.dockerImage);
  }
}

// ══════════════════════════════════════════
// File Search
// ══════════════════════════════════════════
function setupFileSearch() {
  const input = document.getElementById("file-search-input");
  input.addEventListener("input", () => {
    renderFileTree(input.value.trim().toLowerCase());
  });
  input.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      input.value = "";
      document.getElementById("file-search-box").classList.remove("open");
      renderFileTree();
    }
  });
}

function toggleFileSearch() {
  const box = document.getElementById("file-search-box");
  const input = document.getElementById("file-search-input");
  box.classList.toggle("open");
  if (box.classList.contains("open")) {
    input.focus();
  } else {
    input.value = "";
    renderFileTree();
  }
}

// ══════════════════════════════════════════
// File Upload
// ══════════════════════════════════════════
let uploadSelection;

function setupUpload() {
  const input = document.getElementById("file-upload-input");
  input.addEventListener("change", async () => {
    const send=uploadSelection;
    uploadSelection=null;
    const entries=Array.from(input.files,file=>({file,path:file.name}));
    input.value='';
    if(!entries.length||!send)return;
    try{await send(entries,new AbortController().signal)}
    catch(err){setStatus(err.message,'error')}
  });
}

function triggerUpload(targetDir = "") {
  if(!treeWritable())return;
  if(!document.body.classList.contains('desk')){
    uploadSelection=createUploader(targetDir);
    document.getElementById('file-upload-input').click();return;
  }
  addFiles(targetDir,true);
}
// Only reconcile writes with missing receipts. Never infer success from a
// filename or size alone, and bound the read even if the file was replaced.
async function matchesUpload(url,file,signal){
  const response=await workspaceFetch(url,{signal:AbortSignal.any([signal,AbortSignal.timeout(30000)]),cache:'no-store',redirect:'error'});
  if(response.status!==200||!response.body)return false;
  const reader=response.body.getReader();
  let offset=0;
  try{
    const expected=new Uint8Array(await file.arrayBuffer());
    for(;;){
      const {done,value}=await reader.read();
      if(done)return offset===expected.length;
      if(offset+value.length>expected.length)return false;
      for(let i=0;i<value.length;i++)if(value[i]!==expected[offset+i])return false;
      offset+=value.length;
    }
  }finally{await reader.cancel().catch(()=>{})}
}
let disposeFiles;
function addFiles(dir,upload=false){
  if(!treeWritable())return;
  const tr=(en,zh)=>currentLang==='zh'?zh:en;
  const name=S.projectName;
  disposeFiles=fileDialog({tr,upload,dir,showModal,closeModal,api,isArtifact,
    async projects(signal){
      const listSignal=AbortSignal.any([signal,AbortSignal.timeout(30000)]);
      const [local,rooms]=await Promise.all([api('GET','/api/projects',null,listSignal),team.list()]);
      const aliases=new Set(rooms.map(r=>r.source));
      return [...local.filter(p=>!aliases.has(p.name)),...rooms]
        .filter(p=>p.name!==name&&p.source!==name&&p.name!==team.room()?.name)
        .map(p=>({name:p.name,title:p.title||dashboard.titleFor(p.name)}));
    },
    send:createUploader(dir)
  });
}

// The picker needs browser upload progress. Other imports still use fetch.
function uploadWithProgress(url,file,signal,progress){
  return new Promise((resolve,reject)=>{
    signal.throwIfAborted();
    const xhr=new XMLHttpRequest();
    const abort=()=>xhr.abort();
    xhr.open('POST',url);
    bindWorkspace(xhr);
    xhr.setRequestHeader('Content-Type','application/octet-stream');
    xhr.timeout=120000;
    xhr.upload.onprogress=e=>progress(e.loaded);
    xhr.responseType='json';
    xhr.onload=()=>resolve({status:xhr.status,ok:xhr.status>=200&&xhr.status<300,json:()=>xhr.response});
    xhr.onabort=xhr.ontimeout=xhr.onerror=()=>reject(Error('Upload interrupted'));
    xhr.onloadend=()=>signal.removeEventListener('abort',abort);
    signal.addEventListener('abort',abort,{once:true});
    xhr.send(file);
  });
}

// Capture the destination when opening the picker, before the OS returns files.
function createUploader(dir){
  const tr=(en,zh)=>currentLang==='zh'?zh:en;
  const name=S.projectName,epoch=projectEpoch;
  const uncertain=new Set();
  // Successful files leave the picker queue, even when a later upload fails.
  let sourceUploaded=false;
  return async function send(entries,signal,open=false){
    const current=()=>epoch===projectEpoch&&S.projectName===name;
    const check=()=>{
      if(signal.aborted||!current()||!treeWritable())throw Error(tr('Project or access changed.','项目或权限已变更。'));
    };
    check();
    await refreshFiles();
    check();
    const batch=entries.map(({file,path,uploaded,progress})=>({file,uploaded,progress,path:dir?dir+'/'+path:path}));
    const root='/api/projects/'+enc(name);
    const paths=new Set(S.files),folders=new Set(),verified=new Set();
    async function verify(path,file){
      check();
      const url=root+'/output/'+path.split('/').map(enc).join('/');
      const matches=await matchesUpload(url,file,signal).catch(()=>false);
      check();
      return matches;
    }
    function collectFolders(nodes){
      for(const node of nodes)if(node.type==='dir'){
        folders.add(node.path);
        collectFolders(node.children||[]);
      }
    }
    collectFolders(S.fileTree);
    for(const {file,path} of batch){
      if(path.split('/').some(part=>!part||part.startsWith('.')||part.includes('\\')))
        throw Error(tr('Invalid path','无效路径')+' · '+path);
      if(file.size>25*1024*1024)throw Error(tr('File exceeds 25 MiB','文件超过 25 MiB')+' · '+path);
      if(paths.has(path)&&uncertain.has(path)&&!verified.has(path)){
        if(!await verify(path,file))throw Error(tr('Could not verify the existing file. Check it before retrying.','无法确认已存在文件的内容，请核对后重试。')+' · '+path);
        verified.add(path);
      }else if(paths.has(path)||folders.has(path))throw Error(tr('File or folder already exists','同名文件或文件夹已存在')+' · '+path);
      for(let i=path.indexOf('/');i>=0;i=path.indexOf('/',i+1)){
        const folder=path.slice(0,i);
        if(paths.has(folder))throw Error(tr('A file blocks this folder','同名文件阻止创建文件夹')+' · '+folder);
        folders.add(folder);
      }
      paths.add(path);
    }
    let completed=0;
    try{
      for(const {file,path,uploaded,progress} of batch){
        check();
        if(!verified.has(path)){
          let result;
          try{
            const url=root+'/new-asset/'+path.split('/').map(enc).join('/');
            result=progress?await uploadWithProgress(url,file,signal,progress):await workspaceFetch(url,{
              method:'POST',body:file,signal:AbortSignal.any([signal,AbortSignal.timeout(120000)]),
              redirect:'error',headers:{'Content-Type':'application/octet-stream'}
            });
            const receipt=await result.json();
            if(!result.ok||receipt.ok!==true)throw Error(receipt.error||String(result.status));
          }catch(err){
            check();
            if(result&&result.status>=400&&result.status<500)throw Error(err.message+' · '+path);
            uncertain.add(path);
            if(!await verify(path,file))throw Error(tr('Upload unconfirmed. Retry to check the file.','上传结果未确认，请重试以核对文件。')+' · '+path);
          }
        }
        uncertain.delete(path);
        if(file.size&&/\.tex$/i.test(path))sourceUploaded=true;
        uploaded?.();
        completed++;
      }
    }catch(err){
      if((signal.aborted||completed||uncertain.size)&&current())await refreshFiles().catch(()=>{});
      throw err;
    }
    if(!current()||signal.aborted)return;
    try{
      if(dir)expandedDirs.add(dir);
      await refreshFiles();
      if(signal.aborted||!current())return;
      if(open)await openFile(batch[0].path,false,null,signal);
      else showToast(t('uploaded').replace('{n}',completed),'success');
    }catch{
      if(current())showToast(tr('Files saved. Reload to refresh the file list.','文件已保存，请刷新页面更新文件列表。'),'error');
    }
    // A failed tree refresh does not invalidate confirmed writes.
    if(sourceUploaded&&current()&&!signal.aborted&&treeWritable()&&S.files.includes(S.mainFile)){
      sourceUploaded=false;
      if(S.compiling)S.manualBuild=true;
      else compile();
    }
  };
}
async function createBibliography(path,content){
  if(!treeWritable())throw Error(currentLang==='zh'?'需要编辑权限':'Editing access required');
  const root='/api/projects/'+enc(S.projectName),epoch=projectEpoch;
  const file=new Blob([content]),target=path.split('/').map(enc).join('/');
  let response;
  try{
    response=await workspaceFetch(root+'/new-asset/'+target,{
      method:'POST',body:file,redirect:'error',signal:AbortSignal.timeout(30000),headers:{'Content-Type':'application/octet-stream'}
    });
    if(response.ok&&(await response.json()).ok)return;
  }catch{/* Verify an ambiguous result against the original file below. */}
  if(response?.status===409)throw Error(currentLang==='zh'?'文件已存在，请重新打开参考文献面板。':'File already exists. Reopen References.');
  if(epoch===projectEpoch&&treeWritable()&&(!response||response.ok||response.status>=500)){
    if(await matchesUpload(root+'/output/'+target,file,AbortSignal.timeout(30000)).catch(()=>false))return;
  }
  throw Error(currentLang==='zh'?'无法确认文献文件已创建，请检查文件列表。':'Could not confirm bibliography creation. Check the file list.');
}
function treeWritable(){
  return !viewing&&!['view','review'].includes(team.room()?.access);
}
function fileActions(row,node){
  const more=document.createElement('button');
  more.className='file-more';
  more.innerHTML='<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><circle cx="8" cy="3" r="1.5"/><circle cx="8" cy="8" r="1.5"/><circle cx="8" cy="13" r="1.5"/></svg>';
  more.setAttribute('aria-label',(currentLang==='zh'?'更多操作 ':'More actions for ')+node.name);
  more.onclick=e=>{
    const r=row.getBoundingClientRect();
    if(node.type==='dir'){
      selectedTreeFolder=node.path;
      document.querySelectorAll('#file-tree .active').forEach(el=>el.classList.remove('active'));
      row.classList.add('active');
    }
    fileContextMenu({clientX:r.right,clientY:r.bottom+4,preventDefault:()=>e.preventDefault(),stopPropagation:()=>e.stopPropagation()},node);
  };
  row.append(more);
}
// ══════════════════════════════════════════
// Context Menu
// ══════════════════════════════════════════
function closeContextMenu() {
  document.getElementById("context-menu").classList.remove("open");
}

function showContextMenu(e, items) {
  e.preventDefault();
  e.stopPropagation();

  const menu = document.getElementById("context-menu");
  menu.innerHTML = "";
  for (const item of items) {
    if (item === "sep") {
      const sep = document.createElement("div");
      sep.className = "context-menu-sep";
      menu.appendChild(sep);
      continue;
    }
    const div = document.createElement("button");
    div.className = "context-menu-item" + (item.danger ? " danger" : "");
    div.textContent = item.label;
    div.onclick = () => { closeContextMenu(); item.action(); };
    menu.appendChild(div);
  }

  // Position the menu
  menu.style.left = e.clientX + "px";
  menu.style.top = e.clientY + "px";
  menu.classList.add("open");

  // Adjust if overflows
  requestAnimationFrame(() => {
    const rect = menu.getBoundingClientRect();
    if (rect.right > window.innerWidth) menu.style.left = (window.innerWidth - rect.width - 4) + "px";
    if (rect.bottom > window.innerHeight) menu.style.top = (window.innerHeight - rect.height - 4) + "px";
  });
}

document.addEventListener("click", closeContextMenu);
document.addEventListener("contextmenu", (e) => {
  // Close any open context menu when right-clicking elsewhere
  const menu = document.getElementById("context-menu");
  if (menu.classList.contains("open") && !menu.contains(e.target)) {
    closeContextMenu();
  }
});

function fileContextMenu(e, node) {
  const items = [];
  if (node.type === "file") {
    if(!document.body.classList.contains("desk"))items.push({ label: t("open"), action: () => openFile(node.path) });
  }
  const zh=currentLang==='zh';
  if(treeWritable()&&!team.room())items.push({label:t('rename'),action:()=>showRenameModal(node)});
  items.push({label:zh?'复制路径':'Copy path',action:async()=>{
    try {
      await navigator.clipboard.writeText(node.path);
      showToast(zh?'路径已复制':'Path copied','success');
    } catch { showToast(zh?'无法复制路径':'Could not copy path','error'); }
  }});
  if(node.type==='file'){
    items.push({label:t('download'),action:()=>downloadFile(node.path)});
    if(treeWritable()&&(!team.room()||team.room().access==='owner')&&node.path.toLowerCase().endsWith('.tex')&&node.path!==S.mainFile)items.push({
      label:zh?'设为主文档':'Set as main document',action:()=>{
        const select=document.getElementById('main-file-select');
        select.value=node.path;
        if(select.value)select.dispatchEvent(new Event('change'));
      }
    });
  }
  if(treeWritable()){
    if(!team.room())items.push('sep',{label:t('delete'),danger:true,action:()=>confirmDelete(node)});
    if(node.type==='dir')items.push('sep',
      {label:zh?'新建文件':'New file',action:()=>showNewFileInDirModal(node.path)},
      {label:zh?'新建文件夹':'New folder',action:()=>showNewFolderInDirModal(node.path)},
      {label:zh?'上传':'Upload',action:()=>triggerUpload(node.path)});
  }
  showContextMenu(e, items);
}

// Retire open descendants too, otherwise autosave can recreate the old folder.
function treeDescendants(node,paths){
  return [...paths].filter(path=>path===node.path||path.startsWith(node.path+'/'));
}
async function retireTreePaths(node,newPath,current){
  const active=S.activeTab, paths=treeDescendants(node,S.tabs);
  // Invalidate reads that were started before the mutation.
  fileNavigation++;
  for(const path of treeDescendants(node,pendingReads.keys()))pendingReads.delete(path);
  for(const path of paths){
    if(!current())return;
    if(S.modified.has(path))throw Error('Document changed');
    clearTimeout(S.autoSaveTimers.get(path));
    S.autoSaveTimers.delete(path);
    await closeTab(path);
  }
  for(const path of treeDescendants(node,expandedDirs)){
    expandedDirs.delete(path);
    if(newPath)expandedDirs.add(newPath+path.slice(node.path.length));
  }
  saveExpandedDirs();
  selectedTreeFolder=node.type==='dir'&&newPath?newPath:null;
  await refreshFiles();
  if(!current())return;
  if(newPath){
    const moved=path=>newPath+path.slice(node.path.length);
    for(const path of paths){
      if(!current())return;
      await openFile(moved(path));
    }
    if(current()&&active)switchTab(paths.includes(active)?moved(active):active);
  }
  if(current())setStatus(newPath?t('renamed')+': '+newPath:t('deleted')+': '+node.name,'success');
}

let treeBusy=false;
function treeAction(node,operation){
  const epoch=projectEpoch, project=S.projectName;
  const current=()=>epoch===projectEpoch&&project===S.projectName;
  return async value=>{
    if(treeBusy||!current()||!treeWritable()||(node&&team.room()))return;
    const overlay=document.getElementById('modal-overlay');
    const editor=document.getElementById('editor-container');
    const modal=overlay.querySelector('.modal');
    const wasInert=editor.inert;
    const button=modal.querySelector('.primary'),label=button.textContent;
    button.textContent=label+'…';
    button.disabled=true;
    treeBusy=true;
    editor.inert=modal.inert=true;
    overlay.setAttribute('aria-busy','true');
    let committed=false;
    try{
      if(node){
        // A pending main document change must reach the server before a rename.
        await configQueue;
        if(!current())return;
        // Finish pending writes before moving/removing the path they target.
        for(const path of treeDescendants(node,S.modified)){
          if(!current())return;
          await saveCurrentFile(true,path);
        }
        if(!current()||team.room()||!treeWritable())return;
        if(treeDescendants(node,S.modified).length)
          throw Error(currentLang==='zh'?'仍有未保存的更改，请重试':'Unsaved changes remain. Please retry.');
      }
      const result=await operation('/api/projects/'+enc(project),AbortSignal.timeout(30000),value);
      committed=true;
      if(!current())return;
      if(result.main_file)S.mainFile=result.main_file;
      if(node){
        moveCommentDraft(project,node.path,result.new_path);
        invalidateAttachments(project,node.path);
        await retireTreePaths(node,result.new_path,current);
      }else{
        const parent=result.path.split('/').slice(0,-1).join('/');
        if(parent)expandedDirs.add(parent);
        if(result.createdFile){
          await refreshFiles();
          if(current())await openFile(result.path);
          return;
        }
        expandedDirs.add(result.path);
        selectedTreeFolder=result.path;
        saveExpandedDirs();
        await refreshFiles();
      }
    }catch(err){
      if(current())showToast(committed?(currentLang==='zh'?'服务器已完成操作，请刷新文件列表。':'Change saved on the server. Reload to refresh the file list.'):err.message,'error');
    }finally{
      treeBusy=false;
      button.disabled=false;
      button.textContent=label;
      overlay.removeAttribute('aria-busy');
      modal.inert=false;editor.inert=wasInert;
      if(committed&&current())closeModal();
    }
  };
}

function showRenameModal(node) {
  const oldName = node.name;
  const rename=treeAction(node,(root,signal,newName)=>{
    const newPath=node.path.slice(0,-oldName.length)+newName;
    return api('POST',root+'/rename',{old_path:node.path,new_path:newPath},signal);
  });
  showModal(t("rename_title"), `<input id="inp-rename" autofocus>`, [
    { label: t("cancel"), action: closeModal },
    { label: t("rename"), primary: true, action: async () => {
      const newName = document.getElementById("inp-rename").value.trim();
      if (!newName || newName === oldName) { closeModal(); return; }
      if(newName.startsWith('.')||/[\\/]/.test(newName)){
        showToast(currentLang==='zh'?'无效名称':'Invalid name','error');
        return;
      }
      await rename(newName);
    }},
  ]);
  const inp=document.getElementById('inp-rename');
  inp.value=oldName;inp.focus();inp.select();
}

function confirmDelete(node) {
  const msg = t("confirm_delete").replace("{name}", node.name);
  showModal(t("delete"), `<p style="margin-bottom:14px">${escapeHtml(msg)}</p>`, [
    { label: t("cancel"), action: closeModal },
    { label: t("delete"), primary: true, action: treeAction(node,(root,signal)=>
      api('DELETE',root+'/files/'+enc(node.path),null,signal)) },
  ]);
}

async function downloadFile(filePath) {
  const epoch=projectEpoch;
  try {
    const doc=S.editors.get(filePath)?.view.state.doc;
    // Unsaved text belongs to the visible buffer. Fetch other files under
    // the initiating workspace, even when another tab changes the session.
    const blob=doc&&S.modified.has(filePath)
      ?new Blob([doc.toString()],{type:'text/plain;charset=utf-8'})
      :await assetBlob(await workspaceFetch(outputPath(filePath),{cache:'no-store',redirect:'error'}));
    if(epoch!==projectEpoch)return;
    const a=document.createElement('a');
    a.href=URL.createObjectURL(blob);
    a.download=filePath.split('/').pop();
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    a.click();
  } catch {
    if(epoch===projectEpoch)showToast(currentLang==='zh'?'文件下载失败，请重试。':'File download failed. Please retry.','error');
  }
}

function outputPath(filePath){
  return '/api/projects/'+enc(S.projectName)+'/output/'+filePath.split('/').map(enc).join('/');
}

function showNewFileInDirModal(dirPath) {
  if(document.body.classList.contains('desk'))return addFiles(dirPath);
  const tr=(en,zh)=>currentLang==='zh'?zh:en;
  const createFile=treeAction(null,async(root,signal)=>{
    const fname=document.getElementById('inp-newfile').value.trim();
    if(fname.split('/').some(part=>!part||part.startsWith('.')||part.includes('\\')))
      throw Error(tr('Invalid file name','无效文件名'));
    const path=dirPath?dirPath+'/'+fname:fname;
    const response=await workspaceFetch(root+'/new-asset/'+path.split('/').map(enc).join('/'),{
      method:'POST',signal,body:new Blob(),headers:{'Content-Type':'application/octet-stream'},redirect:'error'
    });
    if(!response.ok)throw Error(response.status===409?tr('File already exists','同名文件已存在'):tr('Could not create file','创建文件失败'));
    return {createdFile:true,path};
  });
  showModal(t("new_file_title"), `<input id="inp-newfile" placeholder="${t("filename")}" autofocus>`, [
    { label: t("cancel"), action: closeModal },
    { label: t("create"), primary: true, action: createFile },
  ]);
  setTimeout(() => document.getElementById("inp-newfile")?.focus(), 50);
}

function showNewFolderInDirModal(dirPath) {
  if(!treeWritable())return;
  const createFolder=treeAction(null,(root,signal,name)=>
    api('POST',root+'/mkdir',{path:dirPath?dirPath+'/'+name:name},signal));
  showModal(t("new_folder_title"), `<label class="af-folder">${t("foldername")}<input id="inp-newfolder" autocomplete="off" required></label>`, [
    { label: t("cancel"), action: closeModal },
    { label: t("create"), primary: true, action: async () => {
      const fname = document.getElementById("inp-newfolder").value.trim();
      if (!fname) {
        document.getElementById('inp-newfolder').focus();
        return;
      }
      if(fname.startsWith('.')||/[\\/]/.test(fname)){
        showToast(currentLang==='zh'?'无效文件夹名称':'Invalid folder name','error');
        return;
      }
      await createFolder(fname);
    }},
  ]);
  const input=document.getElementById('inp-newfolder');
  input.onkeydown=e=>{
    if(e.key==='Enter'&&!e.isComposing&&!e.repeat){
      e.preventDefault();
      document.querySelector('#modal-actions .primary').click();
    }
  };
  input.focus();
}

// ══════════════════════════════════════════
// Project List (multi-project)
// ══════════════════════════════════════════
// Per-project compile status. localStorage keeps this client-local: another
// browser or device does not see it until the backend exposes a status field.
const COMPILE_STATUS_KEY = "tinyleaf-compile-status:";

function getCompileStatus(projectName) {
  try {
    return JSON.parse(localStorage.getItem(COMPILE_STATUS_KEY + projectName) || "null");
  } catch {
    return null;
  }
}

function setCompileStatus(projectName, status, elapsed = null) {
  if (!projectName) return;
  try {
    localStorage.setItem(
      COMPILE_STATUS_KEY + projectName,
      JSON.stringify({ status, at: Date.now(), elapsed })
    );
  } catch { /* storage full or blocked */ }
}

/** Show the stored compile result for a project, or hide the toolbar badge. */
function restoreCompileBadge(projectName) {
  const badge = document.getElementById("compile-badge");
  if (!badge) return;
  badge.hidden = true;
  badge.textContent = "";
  badge.className = "compile-badge";
  badge.title = "";
  badge.removeAttribute("aria-label");
  const state = getCompileStatus(projectName);
  if (!state) return;
  const ok = state.status === "success";
  const cancelled = state.status === "cancelled";
  const label = ok ? t("compile_success") : cancelled ? t("compile_cancelled") : t("compile_failed");
  const elapsedText = state.elapsed != null ? formatCompileElapsed(state.elapsed) : "";
  badge.hidden = false;
  badge.className = "compile-badge " + (ok ? "success" : cancelled ? "warning" : "error");
  badge.textContent = `${ok ? "✓" : cancelled ? "—" : "✕"} ${elapsedText}`.trim();
  badge.title = `${label} · ${new Date(state.at).toLocaleString()}`;
  badge.setAttribute("aria-label", badge.title);
}

async function showProjectList() {
  localStorage.removeItem("tinyleaf-project");
  clearTimeout(_deepLinkTimer);
  clearDeepLink();
  // Drop the previous project's file list so Ctrl+P cannot offer stale files.
  S.files = [];
  S.fileTree = [];
  document.getElementById("app").classList.add("project-list-mode");
  document.getElementById("project-list-view").style.display = "block";
  document.getElementById("editor-view").style.display = "none";
  document.getElementById("toolbar-project").style.display = "none";
  document.getElementById("toolbar-project-name").style.display = "none";
  document.getElementById("btn-sidebar-toggle").style.display = "none";
  document.getElementById("btn-sidebar-status-toggle").style.display = "none";
  document.getElementById("layout-switcher").style.display = "none";

  const projects = await api("GET", "/api/projects");
  // Sort by the persisted mode: last opened (default) or name.
  S.projectSort = localStorage.getItem("tinyleaf-project-sort") || "last_opened";
  const sortSelect = document.getElementById("project-sort");
  if (sortSelect) sortSelect.value = S.projectSort;
  projects.sort((a, b) => {
    if (S.projectSort === "name") return a.name.localeCompare(b.name);
    const ta = a.last_opened || "";
    const tb = b.last_opened || "";
    if (tb !== ta) return tb.localeCompare(ta);
    return a.name.localeCompare(b.name);
  });
  const grid = document.getElementById("project-grid");
  grid.innerHTML = "";

  for (const p of projects) {
    const card = document.createElement("div");
    card.className = "project-card" + (p.exists === false ? " stale" : "");
    card.dataset.testid = "project-card";
    card.dataset.project = p.name;
    card.tabIndex = 0;
    card.setAttribute("aria-label", `${p.name} — ${p.path || ""}`);
    card.addEventListener("keydown", (e) => {
      if (e.target !== card) return;
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        if (p.exists !== false) openProject(p.name);
      }
    });
    const timeStr = p.last_opened
      ? new Date(p.last_opened).toLocaleString()
      : (p.added_at ? new Date(p.added_at).toLocaleString() : "");
    const gitBadge = p.git ? `<span class="git-badge" title="Git repository"><svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" fill="none" stroke-width="2"><line x1="6" y1="3" x2="6" y2="15"/><circle cx="18" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M18 9a9 9 0 0 1-9 9"/></svg></span>` : "";
    const compileState = getCompileStatus(p.name);
    const compileStatusText = compileState
      ? `${t(compileState.status === "success" ? "compile_success" : "compile_failed")} · ${new Date(compileState.at).toLocaleString()}`
      : "";
    const compileBadge = compileState
      ? `<span class="compile-card-badge ${compileState.status === "success" ? "success" : "error"}" data-testid="project-compile-badge" title="${escapeHtml(compileStatusText)}" aria-label="${escapeHtml(compileStatusText)}">${compileState.status === "success" ? "✓" : "✕"}</span>`
      : "";
    card.innerHTML = `<h3>${escapeHtml(p.name)} ${gitBadge}${compileBadge}</h3>`
      + `<div class="project-path" title="${escapeHtml(p.path || "")}">${escapeHtml(p.path || "")}</div>`
      + `<div class="project-time" data-testid="project-time">${escapeHtml(timeStr)}</div>`
      + `<button class="rename-btn" title="${t("rename_project")}" aria-label="${escapeHtml(t("rename_project"))}" data-testid="project-rename"><svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" fill="none" stroke-width="2"><path d="M17 3a2.83 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/></svg></button>`
      + `<button class="remove-btn" title="${t("remove_project")}" aria-label="${escapeHtml(t("remove_project"))}" data-testid="project-remove"><svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" fill="none" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>`
      + `<button class="open-btn" data-testid="project-open" aria-label="${escapeHtml(`${t("open")} ${p.name}`)}">${escapeHtml(t("open"))}</button>`;
    if (p.exists !== false) {
      card.onclick = (e) => {
        if (!e.target.closest(".remove-btn") && !e.target.closest(".rename-btn") &&
            !e.target.closest(".open-btn")) openProject(p.name);
      };
    }
    card.querySelector(".rename-btn").onclick = (e) => { e.stopPropagation(); showRenameProjectModal(p.name); };
    card.querySelector(".remove-btn").onclick = (e) => { e.stopPropagation(); showRemoveProjectModal(p.name); };
    card.querySelector(".open-btn").onclick = (e) => {
      e.stopPropagation();
      if (p.exists !== false) openProject(p.name);
    };
    grid.appendChild(card);
  }

  // Restore view mode
  applyViewMode(localStorage.getItem("tinyleaf-view-mode") || "grid");

  // Clear search
  const searchInput = document.getElementById("project-search");
  if (searchInput) searchInput.value = "";
}

function applyViewMode(mode) {
  const grid = document.getElementById("project-grid");
  if (mode === "list") {
    grid.classList.add("list-view");
  } else {
    grid.classList.remove("list-view");
  }
  document.getElementById("btn-view-grid").classList.toggle("active", mode !== "list");
  document.getElementById("btn-view-list").classList.toggle("active", mode === "list");
  localStorage.setItem("tinyleaf-view-mode", mode);
}

document.getElementById("btn-view-grid").onclick = () => applyViewMode("grid");
document.getElementById("btn-view-list").onclick = () => applyViewMode("list");
const projectSortSelect = document.getElementById("project-sort");
if (projectSortSelect) {
  projectSortSelect.onchange = (e) => {
    localStorage.setItem("tinyleaf-project-sort", e.target.value);
    closeOverflowMenus();
    showProjectList();
  };
}
document.getElementById("btn-open-folder").onclick = showOpenFolderModal;
document.getElementById("btn-new-project").onclick = showCreateProjectModal;
document.getElementById("project-search").oninput = (e) => {
  const q = e.target.value.toLowerCase();
  document.querySelectorAll("#project-grid .project-card:not(.create-new)").forEach(card => {
    const name = card.querySelector("h3")?.textContent.toLowerCase() || "";
    const path = card.querySelector(".project-path")?.textContent.toLowerCase() || "";
    card.style.display = (name.includes(q) || path.includes(q)) ? "" : "none";
  });
};

function showCreateProjectModal() {
  showModal(t("new_project_title"),
    `<div class="dir-browser" id="create-dir-browser"></div>`
    + `<label style="font-size:12px;color:var(--text-dim);margin-bottom:4px;display:block">${t("project_name")}</label>`
    + `<input type="text" id="inp-project-name" placeholder="${t("project_name")}">`,
    [
      { label: t("cancel"), action: closeModal },
      { label: t("create"), primary: true, action: async () => {
        const name = document.getElementById("inp-project-name").value.trim();
        const parentPath = document.querySelector("#create-dir-browser .dir-path")?.textContent || "";
        if (!name || !parentPath) return;
        const fullPath = parentPath === "/" ? "/" + name : parentPath + "/" + name;
        await api("POST", "/api/projects", { name, path: fullPath });
        closeModal();
        showProjectList();
      }},
    ]);
  loadDirBrowser("create-dir-browser");
  setTimeout(() => document.getElementById("inp-project-name")?.focus(), 50);
}

function showOpenFolderModal() {
  showModal(t("open_folder_title"),
    `<div class="dir-browser" id="open-dir-browser"></div>`
    + `<label style="font-size:12px;color:var(--text-dim);margin-bottom:4px;display:block">${t("project_name")}</label>`
    + `<input type="text" id="inp-folder-name" style="margin-bottom:0" readonly>`,
    [
      { label: t("cancel"), action: closeModal },
      { label: t("select_this_folder"), primary: true, action: async () => {
        const path = document.querySelector("#open-dir-browser .dir-path")?.textContent || "";
        if (!path) return;
        const name = document.getElementById("inp-folder-name").value.trim();
        const body = { path };
        if (name) body.name = name;
        try {
          await api("POST", "/api/projects/register", body);
          closeModal();
          showProjectList();
        } catch (err) {
          setStatus(`Error: ${err.message}`, "error");
        }
      }},
    ]);
  loadDirBrowser("open-dir-browser");
}

function showRenameProjectModal(name) {
  showModal(t("rename_project_title"),
    `<input type="text" id="inp-rename-project" placeholder="${t("project_name")}" autofocus>`,
    [
      { label: t("cancel"), action: closeModal },
      { label: t("rename"), primary: true, action: async () => {
        const newName = document.getElementById("inp-rename-project").value.trim();
        if (!newName || newName === name) { closeModal(); return; }
        try {
          await api("POST", `/api/projects/${enc(name)}/rename-project`, { new_name: newName });
          closeModal();
          setStatus(`${t("renamed")}: ${newName}`, "success");
          showProjectList();
        } catch (e) {
          setStatus(e.message || "Rename failed", "error");
        }
      }},
    ]);
  setTimeout(() => {
    const inp = document.getElementById("inp-rename-project");
    if (inp) { inp.value = name; inp.focus(); inp.select(); }
  }, 50);
}

function showRemoveProjectModal(name) {
  const msg = t("remove_project_confirm").replace("{name}", name);
  showModal(t("remove_project_title"),
    `<p style="margin-bottom:14px">${escapeHtml(msg)}</p>`
    + `<label style="display:flex;align-items:center;gap:8px;font-size:13px;cursor:pointer">`
    + `<input type="checkbox" id="chk-delete-files"> ${t("delete_files_too")}</label>`,
    [
      { label: t("cancel"), action: closeModal },
      { label: t("remove"), primary: true, action: async () => {
        const deleteFiles = document.getElementById("chk-delete-files").checked;
        await api("DELETE", `/api/projects/${enc(name)}`, { delete_files: deleteFiles });
        closeModal();
        showProjectList();
      }},
    ]);
}

// ── Directory Browser ──
async function loadDirBrowser(containerId, startPath) {
  const container = document.getElementById(containerId);
  const path = startPath || "~";
  const data = await api("GET", `/api/fs/browse?path=${encodeURIComponent(path)}`);
  renderDirBrowser(containerId, data.path, data.dirs);
}

function renderDirBrowser(containerId, currentPath, dirs) {
  const container = document.getElementById(containerId);
  container.innerHTML = `<div class="dir-path">${escapeHtml(currentPath)}</div><div class="dir-list"></div>`;
  const list = container.querySelector(".dir-list");

  // Auto-fill project name from path basename (Open Folder modal only)
  const nameInput = document.getElementById("inp-folder-name");
  if (nameInput) {
    const basename = currentPath.replace(/\/+$/, "").split("/").pop() || "";
    nameInput.value = basename;
  }

  // Parent directory entry
  const parentPath = currentPath.replace(/\/[^/]+\/?$/, "") || "/";
  if (currentPath !== "/") {
    const parentItem = document.createElement("div");
    parentItem.className = "dir-item parent-dir";
    parentItem.innerHTML = `<svg viewBox="0 0 24 24"><polyline points="15 18 9 12 15 6"/></svg> ..`;
    parentItem.onclick = () => navigateDir(containerId, parentPath);
    list.appendChild(parentItem);
  }

  for (const d of dirs) {
    const item = document.createElement("div");
    item.className = "dir-item";
    item.innerHTML = `<svg viewBox="0 0 24 24"><path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z"/></svg>${escapeHtml(d)}`;
    const fullPath = currentPath === "/" ? "/" + d : currentPath + "/" + d;
    item.onclick = () => navigateDir(containerId, fullPath);
    list.appendChild(item);
  }

  if (dirs.length === 0 && currentPath === "/") {
    const empty = document.createElement("div");
    empty.className = "dir-item";
    empty.style.color = "var(--text-dim)";
    empty.textContent = "(empty)";
    list.appendChild(empty);
  }
}

async function navigateDir(containerId, path) {
  try {
    const data = await api("GET", `/api/fs/browse?path=${encodeURIComponent(path)}`);
    renderDirBrowser(containerId, data.path, data.dirs);
  } catch (err) {
    setStatus(`Error: ${err.message}`, "error");
  }
}

// ══════════════════════════════════════════
// Open Project
// ══════════════════════════════════════════
let projectEpoch=0, navigationRequest=0, buildStream, symbolRequest=0;
let configQueue=Promise.resolve(), configPending=new Map(), selectedEngine;
let paperRevision=0, paperTimer, paperPending=false;
const paperNotice=document.getElementById('paper-preview-notice');
paperNotice.querySelector('button').onclick=()=>{
  if(!S.compiling&&treeWritable())compile();
};
function showMissingMap(){
  if(!treeWritable())return;
  const zh=currentLang==='zh';
  paperNotice.querySelector('span').textContent=zh?'此 PDF 缺少定位数据，请重新编译。':'Recompile to enable source navigation for this PDF.';
  paperNotice.querySelector('button').textContent=zh?'重新编译':'Recompile';
  paperNotice.hidden=false;
}
function queuePaperBuild(){
  clearTimeout(paperTimer);
  const epoch=projectEpoch;
  paperTimer=setTimeout(()=>{
    if(epoch!==projectEpoch||!paperPending||!treeWritable()||!S.files.includes(S.mainFile))return;
    // Do not cancel a build already in progress. Its completion schedules
    // the most recent revision if the submitted snapshot was superseded.
    if(!S.compiling)compile(false,true,true);
  },1000);
}
function paperChanged(activity){
  if(!activity||!(activity.changed>paperRevision))return false;
  paperRevision=activity.changed;
  scheduleSymbolRefresh();
  paperPending=true;
  paperNotice.hidden=true;
  queuePaperBuild();
  return true;
}
function paperPreview(preview,loaded=false){
  if(!preview||!paperPending||!paperRevision||!(preview.started>=paperRevision))return false;
  const full=S.mainFile.replace(/\.tex$/i,'.pdf');
  const path=compileOption('draft')&&!S.useDocker?'build/draft/'+full:full;
  if(preview.path!==path)return false;
  if(loaded){
    paperPending=false;
    clearTimeout(paperTimer);
    paperNotice.hidden=true;
  }
  return true;
}
function fileStamp(path,nodes=S.fileTree){
  for(const node of nodes){
    if(node.path===path)return node.mtime*1e6;
    const stamp=node.children&&fileStamp(path,node.children);
    if(stamp)return stamp;
  }
  return 0;
}
function leaveProject(){
  paperRevision=0;
  paperPending=false;
  clearTimeout(paperTimer);
  paperNotice.hidden=true;
  // Dispose sidebar requests and save drafts while the old project is still active.
  team.closePanel();
  cancelProjectSearch();
  gitLogRequest++;worktreeRequest++;
  document.getElementById('git-branch-dropdown').style.display='none';
  document.getElementById('git-worktree-list').replaceChildren();
  document.getElementById("git-log-list").replaceChildren();
  if(document.getElementById("diff-pane").classList.contains("open"))closeDiffPane();
  closeContextMenu();closeModal();
  previewTransfer?.abort();
  projectEpoch++;
  configPending=new Map();
  clearTimeout(S.autoCompileTimer);
  clearTimeout(_symbolRefreshTimer);
  symbolRequest++;
  S.projectSymbols={labels:[],citations:[]};
  buildStream?.close();
  buildStream=null;
  S.manualBuild=S.pendingBuild=false;
  resetTabBuild();
  if(S.compiling){
    S.compiling=false;
    S.compileId=null;
    document.dispatchEvent(new Event('compile-state'));
    finishCompileUI('detached');
  }
}
async function openProject(name) {
  if(treeBusy)return;
  const request=++navigationRequest;
  // About to close every tab: save any dirty ones first, whether this is a
  // project switch or a reopen of the same project from the list.
  if(S.projectName)await saveDirtyTabs();
  if(treeBusy||request!==navigationRequest)return;
  leaveProject();
  const epoch=projectEpoch;
  fileNavigation++;
  pendingReads.clear();
  document.title=name;
  // Clear any tabs from a previous project before switching
  if (S.tabs.length) closeAllTabs();
  S.modified.clear();
  if(S.projectName!==name)searchBox.value=''
  S.projectName = name;
  restoreExpandedDirs();
  S.files=[];S.fileTree=[];S.gitFiles=[];S.gitEnabled=false;
  document.getElementById('git-files').replaceChildren();
  document.getElementById('git-branch').textContent='';
  document.getElementById('git-commit-msg').value='';
  document.getElementById('btn-git-commit-selected').disabled=false;
  renderFileTree();
  S.projectUrl=accountRoot.workspace?dashboard.url(name):null;
  if(S.projectUrl)window.history.replaceState(null,'',S.projectUrl);
  clearLog();
  team.activate();
  if(!localStorage.getItem('desk-overall')&&!localStorage.getItem('home-theme'))
    setTheme(team.room()?.access==='view'?'system':'dark',false);
  localStorage.setItem("tinyleaf-project", name);
  document.getElementById("project-name").textContent = team.room()?.title||name;
  restoreCompileBadge(name);
  document.getElementById("app").classList.remove("project-list-mode");
  document.getElementById("project-list-view").style.display = "none";
  document.getElementById("editor-view").style.display = "flex";
  document.getElementById("toolbar-project").style.display = "flex";
  document.getElementById("toolbar-project-name").style.display = "flex";
  document.getElementById("btn-sidebar-toggle").style.display = "";
  document.getElementById("btn-sidebar-status-toggle").style.display = "";
  document.getElementById("layout-switcher").style.display = "";

  // Clear previous project state
  releasePdfDocument();
  S.pdfUrl = null;
  S.localPreviewId = null;
  pdfLoadId++;
  S.loadingPreview=false;updatePreviewBusy();
  document.dispatchEvent(new Event('preview-change'));
  S.pdfTextPages = null;
  S.pdfSearchMatches = [];
  S.pdfSearchIndex = -1;
  closePdfSearch();
  const pdfContainer = document.getElementById("pdf-container");
  pdfContainer.innerHTML = `<div class="pdf-placeholder" data-i18n="compile_to_preview">${t("compile_to_preview")}</div>`;
  setPdfStatus(t("no_pdf"));

  const config = await api("GET", `/api/projects/${enc(name)}/config`);
  if(epoch!==projectEpoch)return;
  paperRevision=config.paperActivity?.changed||0;
  S.texVersions=config.texlive_versions||[];
  S.texVersion=config.texlive;
  selectedEngine=document.getElementById("engine-select").value = config.engine && config.engine !== 'pdflatex' ? config.engine : 'latexmk';

  // Sync auto-compile toggle with project config
  S.autoCompile = config.auto_compile === true;
  document.getElementById("auto-compile-toggle").checked = S.autoCompile;

  // Missing overrides use the server defaults, never the previous project.
  S.useDocker=config.use_docker??defaultDocker;
  document.getElementById("docker-toggle").checked=S.useDocker;
  syncDockerRows();
  const image=config.docker_image||defaultImage;
  if(image!==S.dockerImage){
    S.dockerImage=image;
    await loadDockerImages(true);
    if(epoch!==projectEpoch)return;
  }

  await refreshFiles();
  if(epoch!==projectEpoch)return;
  fetchProjectSymbols(); // non-blocking symbol fetch for autocomplete

  // Populate main file selector
  S.mainFile = config.main_file || _detectMainFile();
  _populateMainFileSelect();

  // Restore persisted tabs (drop paths that no longer exist).
  const persisted = loadPersistedTabs();
  const validTabs = persisted.tabs.filter((p) => S.files.includes(p));
  const failedTabs=[];
  if (validTabs.length > 0) {
    // Opening a tab normally saves the entire list. Do not replace the
    // previous session with a partial list during a slow or failed restore.
    restoringTabs = epoch;
    try {
      for (const path of validTabs) {
        try { await openFile(path); } catch { failedTabs.push(path); }
        if(epoch!==projectEpoch)return;
      }
      if(S.tabs.includes(persisted.active))switchTab(persisted.active);
      if(!S.tabs.length && S.files.includes(S.mainFile) && !validTabs.includes(S.mainFile)){
        try { await openFile(S.mainFile); } catch { failedTabs.push(S.mainFile); }
        if(epoch!==projectEpoch)return;
      }
    } finally {
      if(restoringTabs===epoch)restoringTabs=null;
    }
    if(failedTabs.length){
      showToast((currentLang==='zh'?'部分标签页未能恢复：':'Could not restore tabs: ')+failedTabs.join(', '),'warn');
    }else persistTabs();
  } else if (S.files.includes(S.mainFile)) {
    await openFile(S.mainFile);
  } else if (S.files.length > 0) {
    await openFile(S.files[0]);
  }

  if(epoch!==projectEpoch)return;
  if(!team.room())await refreshGit();
  if(epoch!==projectEpoch)return;

  // Keep the large full document out of the fast preview's startup path.
  modeSelect().value = localStorage.getItem("tinyleaf-paper-mode") === "full" ? "full" : "body";
  updateMode();
  const fullName = S.mainFile.replace(/\.tex$/i, ".pdf");
  const draft = compileOption('draft') && !S.useDocker;
  const pdfName = draft ? "build/draft/" + fullName : fullName;
  const stem=pdfName.slice(0,-4);
  const hasMap=S.files.includes(stem+'.synctex.gz')||S.files.includes(stem+'.synctex');
  const canBuild=S.files.includes(S.mainFile)&&treeWritable();
  // Only an authenticated editor can start TeX. A write while all tabs
  // were closed is picked up here, independently of typing preferences.
  const stale=paperRevision>fileStamp(pdfName);
  if ((dashboard.takeImport(name)||stale) && canBuild) {
    if(!S.compiling)compile(false,true,stale);
  } else if (S.files.includes(pdfName)) {
    if(!hasMap)showMissingMap();
    loadPDF(`/api/projects/${enc(name)}/output/${pdfName.split("/").map(enc).join("/")}`);
  } else if (draft && S.autoCompile && S.files.includes(S.mainFile)) {
    if(!S.compiling)compile();
  } else if (draft && S.files.includes(fullName)) {
    // A missing draft must not start a build in a manual project.
    loadPDF(`/api/projects/${enc(name)}/output/${fullName.split("/").map(enc).join("/")}`);
  }

  if(!S.loadingPreview&&!S.pdfUrl)document.dispatchEvent(new Event("project-report"));
  // Show shortcuts panel on first visit
  if (S.mode !== "single" && !localStorage.getItem("tinyleaf-shortcuts-seen")) {
    localStorage.setItem("tinyleaf-shortcuts-seen", "1");
    showShortcutsPopup();
  }
  return failedTabs;
}

// ══════════════════════════════════════════
// File Tree
// ══════════════════════════════════════════
let treeRequest=0, appliedTree=0;
async function refreshFiles() {
  const project=S.projectName, request=++treeRequest;
  const tree=await api("GET", `/api/projects/${enc(project)}/files`,null,AbortSignal.timeout(30000));
  if(project!==S.projectName||request<appliedTree)return;
  appliedTree=request;
  S.fileTree=tree;
  // Shared projects deny access to dot paths, including nested ones.
  if(team.room()&&team.room().access!=='owner'){
    const sharedNodes=nodes=>nodes.filter(n=>!n.name.startsWith('.')).map(n=>
      n.children?{...n,children:sharedNodes(n.children)}:n);
    S.fileTree=sharedNodes(S.fileTree);
  }
  // Flatten for quick lookups
  S.files = [];
  function collect(nodes) {
    for (const n of nodes) {
      if (n.type === "file") S.files.push(n.path);
      else if (n.children) collect(n.children);
    }
  }
  collect(S.fileTree);
  // A figure tab owns a blob URL independent of the compiled PDF.
  for(const pane of document.querySelectorAll('#editor-container .project-asset')){
    const path=pane.dataset.path;
    if(!S.files.includes(path)||pane.fileStamp===fileStamp(path))continue;
    const replacement=makeAssetPane(path);
    replacement.classList.toggle('active',pane.classList.contains('active'));
    pane.dispose();
    pane.replaceWith(replacement);
  }
  S.artifactCount = countArtifacts(S.fileTree);
  renderFileTree();
  _populateMainFileSelect();
  updateArtifactToggle();
}

function _detectMainFile() {
  const texFiles = S.files.filter((f) => f.toLowerCase().endsWith(".tex"));
  if (texFiles.includes("main.tex")) return "main.tex";
  // Prefer root-level .tex files with \documentclass (server already detects this)
  const rootTex = texFiles.filter((f) => !f.includes("/"));
  if (rootTex.length > 0) return rootTex[0];
  return texFiles[0] || "main.tex";
}

function _populateMainFileSelect() {
  const sel = document.getElementById("main-file-select");
  const texFiles = S.files.filter((f) => f.toLowerCase().endsWith(".tex"));
  sel.innerHTML = "";
  for (const f of texFiles) {
    addOption(sel, f, f);
  }
  if (texFiles.includes(S.mainFile)) {
    sel.value = S.mainFile;
  } else if (texFiles.length > 0) {
    S.mainFile = texFiles[0];
    sel.value = S.mainFile;
  }
}

// Project names and folder paths can repeat across accounts on a shared device.
function treeStorageKey(kind) {
  return 'tinyleaf-tree:'+JSON.stringify([accountRoot.workspace||null,S.projectName,kind]);
}
const expandedDirs = new Set();
function restoreExpandedDirs() {
  expandedDirs.clear();
  try {
    const saved=JSON.parse(localStorage.getItem(treeStorageKey('folders')));
    if(Array.isArray(saved)){
      for(const path of saved)if(typeof path==='string')expandedDirs.add(path);
      return;
    }
  } catch {}
  expandedDirs.add('tex');
}
function saveExpandedDirs() {
  try { localStorage.setItem(treeStorageKey('folders'), JSON.stringify([...expandedDirs])); } catch {}
}

/**
 * Return the file tree without build artifacts, dropping directories that
 * contain only artifacts. Keep intentionally empty directories.
 */
function _visibleFileTree(nodes) {
  const visible = [];
  for (const node of nodes || []) {
    if (node.type === "file") {
      if (!isArtifact(node.name) && node.path !== ".tinyleaf.json" && node.path !== S.mainFile?.replace(/\.tex$/i, ".pdf")) visible.push(node);
    } else if (node.type === "dir") {
      if (node.path === "build" || node.path === ".vscode") continue;
      const children = _visibleFileTree(node.children || []);
      if (children.length || !node.children?.length) visible.push({ ...node, children });
    } else {
      visible.push(node);
    }
  }
  return visible;
}

function renderFileTree(searchFilter = "") {
  const container = document.getElementById("file-tree");
  container.innerHTML = "";
  const nodes = S.showArtifacts ? (S.fileTree || []) : _visibleFileTree(S.fileTree || []);
  if (searchFilter) {
    renderFilteredFiles(searchFilter, container);
  } else {
    renderTreeNodes(nodes, container, 0);
  }
}

/** Sync the artifact toggle's pressed state, label, and count badge. */
function updateArtifactToggle() {
  const btn = document.getElementById("btn-artifact-toggle");
  const count = document.getElementById("artifact-count");
  if (!btn) return;
  const on = S.showArtifacts;
  btn.classList.toggle("active", on);
  btn.setAttribute("aria-pressed", on ? "true" : "false");
  const label = t(on ? "hide_artifacts" : "show_artifacts");
  btn.title = label;
  btn.setAttribute("aria-label", label);
  if (count) {
    count.textContent = S.artifactCount ? String(S.artifactCount) : "";
    count.hidden = !S.artifactCount;
  }
  btn.hidden = S.artifactCount === 0 && !on;
}

function toggleArtifacts() {
  S.showArtifacts = !S.showArtifacts;
  localStorage.setItem("tinyleaf-show-artifacts", S.showArtifacts ? "1" : "0");
  renderFileTree(document.getElementById("file-search-input")?.value || "");
  updateArtifactToggle();
}

function renderFilteredFiles(query, parent) {
  for (const filePath of S.files) {
    if (!filePath.toLowerCase().includes(query)) continue;
    const name = filePath.split("/").pop();
    if (!S.showArtifacts && isArtifact(name)) continue;
    const div = document.createElement("div");
    div.className = "file-item" + (filePath === S.currentFile ? " active" : "") +
      (isArtifact(name) ? " artifact" : "");
    div.textContent = filePath;
    div.title = filePath;
    div.onclick = () => openFile(filePath);
    parent.appendChild(div);
  }
}

const treeCollator=new Intl.Collator(undefined,{numeric:true,sensitivity:'base'});
let selectedTreeFolder=null;
function renderTreeNodes(nodes, parent, depth) {
  const [field,dir]=(localStorage.getItem('tree-order')||'name:asc').split(':');
  const key=n=>field==='type'&&n.type==='file'?n.name.split('.').pop():'';
  nodes=[...nodes].sort((a,b)=>a.type!==b.type?(a.type==='dir'?-1:1):
    (dir==='desc'?-1:1)*(treeCollator.compare(key(a),key(b))||treeCollator.compare(a.name,b.name)));
  for (const node of nodes) {
    if (node.name === ".tinyleaf.json") continue;

    if (node.type === "dir") {
      const dirEl = document.createElement("div");
      dirEl.className = "tree-dir";

      const header = document.createElement("div");
      header.className = "tree-dir-header"+(selectedTreeFolder===node.path?' active':'');
      header.title=node.path;
      header.style.paddingLeft = (14 + depth * 16) + "px";

      const isOpen = expandedDirs.has(node.path);
      header.innerHTML = `<span class="arrow ${isOpen ? "open" : ""}"><svg viewBox="0 0 24 24"><polyline points="9 18 15 12 9 6"/></svg></span> ${escapeHtml(node.name)}`;
      header.setAttribute('aria-expanded',String(isOpen));
      header.onclick = () => {
        selectedTreeFolder=node.path;
        if (expandedDirs.has(node.path)) expandedDirs.delete(node.path);
        else expandedDirs.add(node.path);
        saveExpandedDirs();
        renderFileTree();
      };
      header.oncontextmenu = e=>{
        selectedTreeFolder=node.path;
        document.querySelectorAll('#file-tree .active').forEach(row=>row.classList.remove('active'));
        header.classList.add('active');
        fileContextMenu(e,node);
      };
      fileActions(header,node);
      dirEl.appendChild(header);

      const childrenEl = document.createElement("div");
      childrenEl.className = "tree-dir-children" + (isOpen ? " open" : "");
      if(isOpen)renderTreeNodes(node.children || [], childrenEl, depth + 1);
      dirEl.appendChild(childrenEl);

      parent.appendChild(dirEl);
    } else {
      const div = document.createElement("div");
      div.className = "file-item" +
        (!selectedTreeFolder&&node.path === S.currentFile ? " active" : "") +
        (/\.(png|jpe?g|pdf|eps|svg|gif|webp|bmp|tiff?)$/i.test(node.name)?' tree-image':'') +
        (S.modified.has(node.path) ? " modified" : "") +
        (isArtifact(node.name) ? " artifact" : "");
      div.style.paddingLeft = (18 + depth * 16) + "px";
      div.textContent = node.name;
      div.title = node.path;
      div.onclick = () => openFile(node.path,true);
      div.oncontextmenu = (e) => fileContextMenu(e, node);
      fileActions(div,node);
      parent.appendChild(div);
    }
  }
}

function locateInTree() {
  selectedTreeFolder=null;
  if (!S.currentFile) return;
  // Expand all parent directories of the current file
  const parts = S.currentFile.split("/");
  for (let i = 1; i < parts.length; i++) {
    expandedDirs.add(parts.slice(0, i).join("/"));
  }
  saveExpandedDirs();
  renderFileTree();
  // Scroll the active item into view after DOM update
  setTimeout(() => {
    const active = document.querySelector("#file-tree .file-item.active");
    if (active) {
      active.scrollIntoView({ block: "center", behavior: "smooth" });
      // Brief flash effect
      active.style.outline = "2px solid var(--accent)";
      setTimeout(() => { active.style.outline = ""; }, 1000);
    }
  }, 50);
}

// ══════════════════════════════════════════
// Editor + Tab Manager
// ══════════════════════════════════════════

// Render the tab bar from S.tabs / S.activeTab. Tabs are clickable;
// each has a dirty marker (•) when modified and a close X.
let previewTab=null;
function pinPreview(path){
 if(path===previewTab){previewTab=null;renderTabs()}
}
function renderTabs() {
  const bar = document.getElementById("editor-tabs");
  if (!bar) return;
  bar.innerHTML = "";
  for (const path of S.tabs) {
    const tab = document.createElement("div");
    const isActive = path === S.activeTab;
    const isDirty = S.modified.has(path);
    tab.className = "editor-tab" + (isActive ? " active" : "") + (isDirty ? " dirty" : "");
    tab.dataset.path = path;
    tab.classList.toggle('figure-tab',isFigure(path));
    if(path===previewTab){tab.classList.add('preview-tab');tab.ondblclick=()=>pinPreview(path)}
    tab.title = path;
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-selected", isActive ? "true" : "false");

    const label = document.createElement("span");
    label.className = "editor-tab-label";
    label.textContent = path.split("/").pop();
    tab.appendChild(label);

    if (isDirty) {
      const dot = document.createElement("span");
      dot.className = "editor-tab-dirty";
      dot.textContent = "•";
      dot.setAttribute("aria-label", "unsaved");
      tab.appendChild(dot);
    }

    const close = document.createElement("span");
    close.className = "editor-tab-close";
    close.textContent = "×";
    close.title = t("close_tab");
    close.onclick = (e) => { e.stopPropagation(); closeTab(path); };
    tab.appendChild(close);

    tab.onclick = () => switchTab(path);
    tab.onmousedown = (e) => {
      // Middle-click closes
      if (e.button === 1) { e.preventDefault(); closeTab(path); }
    };
    bar.appendChild(tab);
  }
}

let restoringTabs=null;
function persistTabs() {
  if (!S.projectName || restoringTabs===projectEpoch) return;
  // Asset tabs have no cursor event. Save the active file immediately so
  // a reload cannot reopen a closed tab or jump back to a previous source.
  if (S._ready && accountRoot.workspace && location.hash!=='#projects') {
    const view=activeEditor();
    const source=S.activeTab ? {project:S.projectName,file:S.activeTab,line:view?lineFromCursor(view):1} : null;
    window.history.replaceState({...window.history.state,source},'');
  }
  const key = treeStorageKey("tabs");
  try {
    localStorage.setItem(key, JSON.stringify({ tabs: S.tabs, active: S.activeTab }));
  } catch {}
}

// Read persisted tabs for a project; returns {tabs:[], active:null} on miss.
function loadPersistedTabs() {
  if (!S.projectName) return { tabs: [], active: null };
  const key = treeStorageKey("tabs");
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return { tabs: [], active: null };
    const obj = JSON.parse(raw);
    return {
      tabs: Array.isArray(obj.tabs) ? obj.tabs : [],
      active: typeof obj.active === "string" ? obj.active : null,
    };
  } catch {
    return { tabs: [], active: null };
  }
}

// Switch the visible editor pane to `path`. No-op if path is not an open tab.
function switchTab(path) {
  if (!path || !S.tabs.includes(path)) return;
  fileNavigation++;
  if(document.getElementById("diff-pane").classList.contains("open"))closeDiffPane();
  selectedTreeFolder=null;
  S.activeTab = path;
  document.dispatchEvent(new Event("review-file"));
  // Show only the matching pane
  document.querySelectorAll(".editor-tab-pane").forEach((p) => {
    p.classList.toggle("active", p.dataset.path === path);
  });
  // Breadcrumb + close button
  const breadcrumb = document.getElementById("breadcrumb-path");
  if (breadcrumb) {
    breadcrumb.textContent = path;
    breadcrumb.title = path;
  }
  const btnClose = document.getElementById("btn-close-file");
  if (btnClose) btnClose.style.display = "";
  document.getElementById("reload-bar")?.remove();
  // Focus the new view
  const entry = S.editors.get(path);
  if (entry && entry.view) {
    try { entry.view.focus(); entry.view.requestMeasure(); } catch {}
  }
  renderTabs();
  renderFileTree();
  // Refresh outline if visible (active file changed)
  const outlineEl = document.getElementById("sidebar-outline");
  if (outlineEl && outlineEl.style.display !== "none") renderOutline();
  persistTabs();
  if(document.body.classList.contains("desk")){
    const active=document.querySelector("#file-tree .file-item.active");
    if(active?.offsetHeight)active.scrollIntoView({block:"nearest"});
    document.querySelector(".editor-tab.active")?.scrollIntoView({block:"nearest",inline:"nearest"});
  }
  scheduleDeepLinkUpdate();
}

// Close a tab. If dirty, prompt to save; aborts on cancel.
async function closeTab(path) {
  if(S.editors.get(path)?.live&&S.modified.has(path)){
    const original=S.editors.get(path);
    try{await team.flush(path)}catch(e){showToast(e.message,'error');return}
    if(original!==S.editors.get(path)||S.modified.has(path))return;
  }
  if (!path || !S.tabs.includes(path)) return;
  if (S.modified.has(path)) {
    const original=S.editors.get(path);
    const msg = (t("tab_unsaved_confirm") || "\"{name}\" has unsaved changes. Close anyway?")
      .replace("{name}", path.split("/").pop());
    if (!await everConfirm(msg,(currentLang==='zh'?'关闭标签页':'Close tab'))) return;
    // Persist before discarding the view so user's work isn't silently lost
    try {
      const entry = S.editors.get(path);
      if (!entry?.view||entry!==original)return;
      if(S.modified.has(path)&&await saveCurrentFile(true,path)===false)return;
      if(entry!==S.editors.get(path)||S.modified.has(path))return;
    } catch(err) {showToast(err.message,'error');return}
    S.modified.delete(path);
  }
  // Destroy view + remove pane
  const entry = S.editors.get(path);
  if (entry && entry.view) { try { entry.view.destroy(); } catch {} }
  S.editors.delete(path);
  if(path===previewTab)previewTab=null;
  document.querySelectorAll(`.editor-tab-pane[data-path]`).forEach((p) => {
    if (p.dataset.path === path) {p.dispose?.();p.remove()}
  });
  // Update tab list
  const idx = S.tabs.indexOf(path);
  if (idx !== -1) S.tabs.splice(idx, 1);
  // Pick a new active tab
  if (S.activeTab === path) {
    if (S.tabs.length === 0) {
      fileNavigation++; // Closing the last tab also supersedes pending jumps.
      S.activeTab = null;document.dispatchEvent(new Event('review-file'));
      const breadcrumb = document.getElementById("breadcrumb-path");
      if (breadcrumb) { breadcrumb.textContent = "—"; breadcrumb.title = ""; }
      document.getElementById("btn-close-file").style.display = "none";
      document.getElementById("reload-bar")?.remove();
      renderTabs();
      renderFileTree();
      const outlineEl = document.getElementById("sidebar-outline");
      if (outlineEl && outlineEl.style.display !== "none") renderOutline();
    } else {
      const nextIdx = Math.min(idx, S.tabs.length - 1);
      const previous=entry?.restoreReturn;
      switchTab(previous && previous.id===S.editors.get(previous.path)?.restoreIdentity ? previous.path : S.tabs[nextIdx]);
    }
  } else {
    renderTabs();
    renderFileTree();
  }
  persistTabs();
}

// Cycle through open tabs by `delta` (+1 next, -1 previous). Wraps around.
function cycleTabs(delta) {
  if (S.tabs.length < 2) return;
  const idx = S.tabs.indexOf(S.activeTab);
  if (idx === -1) { switchTab(S.tabs[0]); return; }
  const next = (idx + delta + S.tabs.length) % S.tabs.length;
  switchTab(S.tabs[next]);
}

// Destroy every tab + view. Used on project close / home navigation.
function closeAllTabs() {
  for (const [, entry] of S.editors) {
    if (entry && entry.view) { try { entry.view.destroy(); } catch {} }
  }
  document.querySelectorAll('.project-asset').forEach(p=>p.dispose());
  S.editors.clear();
  S.tabs = [];previewTab=null;
  S.activeTab = null;document.dispatchEvent(new Event('review-file'));
  const container = document.getElementById("editor-container");
  if (container) container.innerHTML = "";
  const bar = document.getElementById("editor-tabs");
  if (bar) bar.innerHTML = "";
  const breadcrumb = document.getElementById("breadcrumb-path");
  if (breadcrumb) { breadcrumb.textContent = "—"; breadcrumb.title = ""; }
  document.getElementById("btn-close-file").style.display = "none";
  document.getElementById("reload-bar")?.remove();
}

// ── LaTeX symbol autocomplete ──

// Fetch \label{} and @cite{} symbols from the project
async function fetchProjectSymbols() {
  const project=S.projectName, ticket=++symbolRequest;
  if (!project) return;
  try {
    const symbols=await api("GET", `/api/projects/${enc(project)}/symbols`);
    if(ticket===symbolRequest&&project===S.projectName)S.projectSymbols=symbols;
  } catch { /* Keep the last successful result for this project. */ }
}

// Debounce wrapper so rapid saves don't spam the endpoint
let _symbolRefreshTimer = null;
function scheduleSymbolRefresh() {
  clearTimeout(_symbolRefreshTimer);
  _symbolRefreshTimer = setTimeout(fetchProjectSymbols, 800);
}

// Open `filePath` as a tab. If already open, just focuses it (no re-fetch).
// PDFs / images / other binaries are routed to preview, not the editor.
// Share an in-flight read, never an editor instance. Only the last navigation
// may take focus, including a click on a tab that is already open.
const pendingReads=new Map();
let fileNavigation=0;
function makeAssetPane(filePath){
  const url=outputPath(filePath);
  const pane=assetPane(filePath,signal=>workspaceFetch(url,{signal,cache:'no-store',redirect:'error'}),pdfjsLib,t('download'),t('image_error'));
  pane.onpointerdown=()=>pinPreview(filePath);
  pane.fileStamp=fileStamp(filePath);
  return pane;
}

async function openFile(filePath,fromTree=false,reload=null,signal=null) {
  const ticket=++fileNavigation, project=S.projectName;
  selectedTreeFolder=null;
  if (!S.projectName) return;
  if(isFigure(filePath)){
    if(!S.tabs.includes(filePath)){
      document.getElementById('editor-container').append(makeAssetPane(filePath));
      activateNewTab(filePath,fromTree);
    }else{
      if(fromTree)pinPreview(filePath);
      switchTab(filePath);
      if(MOBILE_QUERY.matches)setMobilePane('editor');
    }
    return;
  }

  // Binary / unsupported files: show notice instead of opening
  const binExts = [".zip", ".tar", ".gz", ".bz2", ".xz", ".7z", ".rar",
    ".exe", ".dll", ".so", ".dylib", ".o", ".a",
    ".woff", ".woff2", ".ttf", ".otf", ".eot",
    ".mp3", ".mp4", ".avi", ".mov", ".wav", ".flac",
    ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx"];
  if (binExts.some(e => filePath.toLowerCase().endsWith(e))) {
    setStatus(t("binary_not_supported"), "warning");
    return;
  }

  // Already open → just focus it
  if (!reload && S.tabs.includes(filePath) && S.editors.has(filePath)) {
    if(fromTree)pinPreview(filePath);
    switchTab(filePath);
    if (MOBILE_QUERY.matches) setMobilePane("editor");
    return;
  }

  // Fetch + create a new editor in its own pane
  // Explicit reloads (including after a restore) must start a fresh read.
  // A pending read may have captured the file before the latest save.
  let read=reload?null:pendingReads.get(filePath);
  if(!read){
    read=Promise.all([
      accountRoot.workspace?team.sync(filePath):api("GET", `/api/projects/${enc(project)}/files/${enc(filePath)}`),
      getLangExtension(filePath)
    ]);
    if(!reload)pendingReads.set(filePath,read);
  }
  let data,langExt;
  try{[data,langExt]=await read}
  catch(err){
    if(ticket!==fileNavigation||signal?.aborted)return;
    if(!fromTree)throw err;
    showToast(err.message,'error');
    return;
  }finally{
    if(pendingReads.get(filePath)===read)pendingReads.delete(filePath);
  }
  if(ticket!==fileNavigation||project!==S.projectName||signal?.aborted)return;

  if(reload&&(S.activeTab!==filePath||S.editors.get(filePath)!==reload.entry||
      reload.doc!==reload.entry.view.state.doc||reload.version!==reload.entry.live?.version))return;
  const pane = document.createElement("div");
  pane.className = "editor-tab-pane";
  pane.dataset.path = filePath;
  document.getElementById("editor-container").appendChild(pane);

  const extensions = [
    warningGutter(filePath),
    lineNumbers(),
    highlightActiveLine(),
    highlightActiveLineGutter(),
    drawSelection(),
    history(),
    bracketMatching(),
    preferenceSlot.of(editorOptions(filePath)),
    foldGutter(),

    sourceSearch((en,zh)=>currentLang==='zh'?zh:en,query=>{
      switchSidebarTab('search')
      searchBox.value=query.search
      for(const [id,key] of [['search-case-cb','caseSensitive'],['search-regex','regexp'],['search-word','wholeWord']])
        document.getElementById(id).setAttribute('aria-pressed',String(query[key]))
      projectSearch(query.search)
    }),
    highlightSelectionMatches(),
    highlightCompartment.of(highlightExtension()),
    proseSlot.of(proseExtension()),viewModeSlot.of(viewModeExtension()),
    keymap.of([
      ...defaultKeymap, ...historyKeymap, ...closeBracketsKeymap,
      ...foldKeymap, ...searchKeymap, indentWithTab,
    ]),
    EditorView.updateListener.of((update) => {
      if(update.selectionSet||update.focusChanged||update.geometryChanged||update.docChanged)
        document.dispatchEvent(new Event('review-selection'));
      if (update.docChanged) {
        if(team.changed(filePath,update)){scheduleOutlineRefresh();return}
        pinPreview(filePath);
        S.modified.add(filePath);
        renderTabs();
        renderFileTree();
        scheduleAutoSave(filePath);
        scheduleOutlineRefresh();
      }
      if (update.selectionSet || update.docChanged) scheduleDeepLinkUpdate();
      if (update.selectionSet) highlightOutlineActive();
    }),
    EditorView.lineWrapping,
  ];
  const live=team.setup(filePath,data,extensions);
  if (langExt) extensions.push(langExt);

  let view;
  try {
    view = new EditorView({
      state: EditorState.create({ doc: data.content, extensions }),
      parent: pane,
    });
  } catch {
    // Language extension may conflict with CDN-loaded core modules; retry without it
    extensions.length = extensions.length - (langExt ? 1 : 0);
    view = new EditorView({
      state: EditorState.create({ doc: data.content, extensions }),
      parent: pane,
    });
  }

  if(reload){
    // Commit the replacement only after the new editor is ready.
    const oldPane=reload.entry.view.dom.closest('.editor-tab-pane');
    reload.entry.view.destroy();
    oldPane?.remove();
    S.modified.delete(filePath);
  }
  S.editors.set(filePath, { view, live, mtime: data.mtime || 0 });
  // Keep the deep link's line in step with scrolling, without racing cursor
  // updates (600 ms vs 400 ms).
  view.scrollDOM.addEventListener("scroll", () => {
    if (S.activeTab !== filePath) return;
    // A deep-link jump scrolls programmatically; do not let that rewrite the
    // hash to the viewport top before the user scrolls.
    if (Date.now() < (S._deepLinkJumpUntil || 0)) return;
    scheduleDeepLinkUpdate(true, 600);
  }, { passive: true });
  view.contentDOM.addEventListener('pointerdown',()=>pinPreview(filePath));
  activateNewTab(filePath,fromTree);
}

function activateNewTab(filePath,fromTree){
  const preview=fromTree&&prefEnabled('preview-tabs')&&prefEnabled('show-editor-tabs');
  const previous=fromTree&&!prefEnabled('show-editor-tabs')?S.activeTab:preview?previewTab:null;
  if(preview)previewTab=filePath;
  if (!S.tabs.includes(filePath)) S.tabs.push(filePath);
  switchTab(filePath);
  if(previous&&previous!==filePath&&!S.modified.has(previous))closeTab(previous);
  if (MOBILE_QUERY.matches) setMobilePane("editor");
}

function scheduleAutoSave(file) {
  clearTimeout(S.autoSaveTimers.get(file));
  if (S.autoSaveInterval <= 0) return;
  const entry=S.editors.get(file);
  S.autoSaveTimers.set(file,setTimeout(()=>{
    S.autoSaveTimers.delete(file);
    if(entry===S.editors.get(file)&&S.modified.has(file))
      saveCurrentFile(false,file).catch(e=>showToast(e.message,"error"));
  },S.autoSaveInterval));
}

async function saveDirtyTabs(forCompile=true) {
  const epoch=projectEpoch;
  await saveBatch(S,file=>saveCurrentFile(forCompile,file),()=>epoch===projectEpoch,
    currentLang==='zh'?'保存未完成，请检查更改后重试':'Save incomplete. Check your changes and retry.');
}

async function saveCurrentFile(forCompile = false,file = S.currentFile) {
  const epoch=projectEpoch, entry=S.editors.get(file);
  const doc = entry?.view.state.doc;
  if(!file||!doc)return false;
  clearTimeout(S.autoSaveTimers.get(file));
  S.autoSaveTimers.delete(file);
  if(S.editors.get(file)?.live)await team.flush(file);
  else {
    const url=`/api/projects/${enc(S.projectName)}/files/${enc(file)}`;
    await writeSnapshot(entry,doc,()=>{
      if(epoch!==projectEpoch||entry!==S.editors.get(file))return;
      return api("PUT",url,{content:doc.toString()});
    });
  }
  if(epoch!==projectEpoch||entry!==S.editors.get(file))return false;
  if (entry.view.state.doc === doc) S.modified.delete(file);
  renderTabs();renderFileTree();
  if(!S.modified.has(file)&&file===S.currentFile)setStatus(`${t("saved")} ${file}`, "success");
  // Refresh symbols for autocomplete when .tex or .bib files change
  if (/\.(tex|ltx|bib|sty|cls)$/i.test(file)) {
    scheduleSymbolRefresh();
  }
  // Refresh outline if the outline tab is visible
  if (document.getElementById("sidebar-outline").style.display !== "none") {
    renderOutline();
  }
  if (S.autoCompile && forCompile !== true) {
    scheduleBuild();
  }
}

function scheduleBuild() {
  clearTimeout(S.autoCompileTimer);
  S.autoCompileTimer = setTimeout(() => {
    if (!S.autoCompile) return;
    if (S.compiling) S.pendingBuild = true;
    else compile();
  }, 180);
}

function modeSelect() { return document.getElementById("paper-mode"); }
function updateMode() {
  modeSelect().value="full";
  modeSelect().disabled=true;
}
function bodyMode() { return false; }
function previewVariant(){return S.pdfUrl?.match(/\/output\/build\/((?:draft|scratch)(?:-body)?)\//)?.[1]||''}
function syncMode(){return S.pdfUrl?.includes('/output/build/tinyleaf/')||previewVariant().endsWith('-body')?1:0}


// Close the active tab (wired to the breadcrumb X button).
function closeFile() {
  if (!S.activeTab) return;
  closeTab(S.activeTab);
}

// ══════════════════════════════════════════
// File Change Detection
// ══════════════════════════════════════════
let _checkTimer = null;

async function checkFileChanges() {
  // A figure tab has no text sync. Check once on returning to the page
  // and while visible so API additions are discoverable here too.
  if(accountRoot.workspace&&S.projectName&&!document.hidden&&S._ready&&
     (!S.currentFile||isFigure(S.currentFile))&&!document.querySelector('#projects-home[open]')){
    const epoch=projectEpoch;
    try{
      const data=await api('GET','/api/projects/'+enc(S.projectName)+'/config',null,AbortSignal.timeout(3000));
      if(epoch===projectEpoch&&data.paperActivity?.changed>paperRevision){
        await refreshFiles();
        if(epoch===projectEpoch)paperChanged(data.paperActivity);
      }
    }catch{} // Retry with the next file watcher tick.
    return;
  }
  if(isFigure(S.currentFile)||team.room()||S.editors.get(S.currentFile)?.live)return;
  if (!S.projectName || !S.currentFile) return;
  // Check current file mtime
  try {
    const current = S.currentFile,original=S.editors.get(current);
    const info = await api("GET",
      `/api/projects/${enc(S.projectName)}/check/${enc(current)}`);
    if (!original || original!==S.editors.get(current) || current !== S.currentFile) return;
    // An externally deleted tab must not prevent the tree from detecting new files.
    if (info.exists !== false && S.fileMtime && info.mtime > S.fileMtime) {
      if (S.modified.has(S.currentFile)) {
        showReloadPrompt();
      } else {
        const entry = S.editors.get(current);
        const disk = await api("GET", `/api/projects/${enc(S.projectName)}/files/${enc(current)}`);
        if (S.currentFile !== current || entry !== S.editors.get(current) || S.modified.has(current)) return;
        if (disk.content === entry.view.state.doc.toString()) entry.mtime = disk.mtime;
        else await reloadCurrentFile();
      }
    }
  } catch {}
  // Refresh file tree for new/deleted files
  try {
    await refreshFiles();
  } catch {}
}

function showReloadPrompt() {
  if (document.getElementById("reload-bar")) return;
  const bar = document.createElement("div");
  bar.id = "reload-bar";
  bar.style.cssText = "background:var(--accent);color:#fff;padding:6px 16px;display:flex;align-items:center;justify-content:space-between;font-size:13px;border-radius:0";
  const btnStyle = "cursor:pointer;background:rgba(255,255,255,0.2);border:none;color:#fff;padding:3px 10px;border-radius:4px";
  bar.innerHTML = `<span>${t("file_changed_externally")}</span>
    <span style="display:flex;gap:8px">
      <button class="reload-btn" style="${btnStyle}">${t("reload")}</button>
      <button class="dismiss-btn" style="${btnStyle}">${t("dismiss")}</button>
    </span>`;
  bar.querySelector(".reload-btn").addEventListener("click", () => reloadCurrentFile());
  bar.querySelector(".dismiss-btn").addEventListener("click", () => bar.remove());
  const container = document.getElementById("editor-container");
  container.parentElement.insertBefore(bar, container);
}

async function reloadCurrentFile() {
  const path=S.activeTab,entry=S.editors.get(path);
  if(!entry||entry.live&&S.modified.has(path))return;
  try{
    await openFile(path,false,{entry,doc:entry.view.state.doc,version:entry.live?.version});
  }catch(err){
    if(entry===S.editors.get(path))showToast(err.message,'error');
  }
}
window.reloadCurrentFile = reloadCurrentFile;

function startFileWatcher() {
  if (_checkTimer) clearInterval(_checkTimer);
  _checkTimer = setInterval(checkFileChanges, 3000);
}

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) checkFileChanges();
});

// ══════════════════════════════════════════
// Compile
// ══════════════════════════════════════════
/** Format milliseconds as a short elapsed label: 8s, 1:05. */
function formatCompileElapsed(ms) {
  const total = Math.max(0, Math.round(ms / 1000));
  if (total < 60) return `${total}s`;
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

// The tab reflects only builds started in this editor, never persisted results.
const tabIcons=new Map();
for(const state of ['idle','compiling','success']){
  const image=new Image();
  image.src='/static/assets/tab-'+state+'-v2.png';
  tabIcons.set(state,image);
}
let tabBuildProject,tabIdleTimer,tabSuccessTimer;
function setTabBuild(state){
  clearTimeout(tabIdleTimer);
  clearTimeout(tabSuccessTimer);
  const icon=document.querySelector('link[rel="icon"]');
  if(!icon)return;
  if(document.getElementById('projects-home')?.open)state='idle';
  if(state==='success'){
    // Give the browser a paint opportunity even for a cached build.
    const remaining=500-(Date.now()-S.compileStartedAt);
    if(remaining>0&&S.compileStartedAt){
      tabSuccessTimer=setTimeout(()=>setTabBuild('success'),remaining);
      return;
    }
    tabIdleTimer=setTimeout(()=>setTabBuild('idle'),30000);
  }
  const href=tabIcons.get(state).src;
  if(icon.href===href)return;
  const next=icon.cloneNode(false);
  next.href=href;
  icon.replaceWith(next);
}
function resetTabBuild(){
  tabBuildProject=null;
  setTabBuild('idle');
}
document.addEventListener('dashboard-open',resetTabBuild);

function updatePreviewBusy() {
  const loading=!!S.loadingPreview;
  document.getElementById('pdf-container').setAttribute('aria-busy',String(loading||S.compiling));
  const refresh=document.querySelector('.viewer-refresh');
  if(refresh){
    refresh.disabled=loading;
    refresh.setAttribute('aria-busy',String(loading));
  }
}

function startCompileUI() {
  tabBuildProject=S.projectName;
  setTabBuild('compiling');
  S.compileStartedAt = Date.now();
  const btn = document.getElementById("btn-compile");
  btn.classList.add("compiling");
  btn.setAttribute('aria-busy','true');
  btn.setAttribute('aria-label',t('cancel'));
  btn.dataset.idleTitle=btn.title;
  btn.title=t('cancel');
  updatePreviewBusy();
  const badge = document.getElementById("compile-badge");
  if (badge) badge.hidden = true;
}

/**
 * Restore the Compile button and show the result badge plus a toast.
 * @param {"success"|"failed"|"cancelled"|"detached"} status
 * @param {{result: Promise<boolean|undefined>, ticket: number}} [preview]
 */
async function finishCompileUI(status,preview) {
  activeCompile=null;
  if(!preview)setTabBuild(status==='success'&&tabBuildProject===S.projectName?'success':'idle');
  updateMode();
  const epoch=projectEpoch;
  if(S.manualBuild && status!=="cancelled")setTimeout(()=>{if(epoch===projectEpoch&&!S.compiling)compile()},0);
  else if (paperPending && status!=='detached') queuePaperBuild();
  else if (S.pendingBuild && status !== "cancelled") scheduleBuild();
  S.manualBuild=false;
  S.pendingBuild = false;
  const elapsed = S.compileStartedAt ? Date.now() - S.compileStartedAt : 0;
  const btn = document.getElementById("btn-compile");
  btn.classList.remove("compiling");
  btn.removeAttribute('aria-busy');
  btn.removeAttribute('aria-label');
  btn.title=btn.dataset.idleTitle||'';
  delete btn.dataset.idleTitle;
  updatePreviewBusy();
  btn.textContent = t("compile");
  S.compileStartedAt = 0;

  if(status==="detached")return;
  setCompileStatus(S.projectName,status,elapsed);
  if(preview){
    // Keep Recompile available during the download. A late preview must
    // never announce success on a newer build or in another project.
    const serial=compileSerial, main=S.mainFile;
    const loaded=await preview.result;
    if(epoch!==projectEpoch||serial!==compileSerial)return;
    if(preview.ticket!==pdfLoadId||main!==S.mainFile){setTabBuild('idle');return}
    if(!loaded){setTabBuild('idle');setStatus(t('pdf_error'),'warning');return}
    setTabBuild('success');
    setStatus(t('compile_success'),'success');
  }
  const ok = status === "success";
  const label = ok ? t("compile_success")
    : status === "cancelled" ? t("compile_cancelled") : t("compile_failed");
  const elapsedText = formatCompileElapsed(elapsed);
  const badge = document.getElementById("compile-badge");
  if (badge) {
    badge.hidden = false;
    badge.className = "compile-badge " +
      (ok ? "success" : status === "cancelled" ? "warning" : "error");
    badge.textContent = `${ok ? "✓" : status === "cancelled" ? "—" : "✕"} ${elapsedText}`;
    badge.title = `${label} · ${elapsedText}`;
    badge.setAttribute("aria-label", badge.title);
  }
  showToast(`${label} (${elapsedText})`, ok ? "success" : status === "cancelled" ? "info" : "error");
}

/** Append a transient toast to the shared polite live region. */
function showToast(message, level = "info") {
  let host = document.getElementById("toast-container");
  if (!host) {
    host = document.createElement("div");
    host.id = "toast-container";
    // Visual only: #status-left already announces compile results, so a live
    // toast would repeat the same message to screen readers.
    document.body.appendChild(host);
  }
  const toast = document.createElement("div");
  toast.className = "toast " + level;
  toast.textContent = message;
  host.appendChild(toast);
  setTimeout(() => {
    toast.classList.add("hide");
    setTimeout(() => toast.remove(), 250);
  }, 3500);
}

function optionKey(key){return 'paper-'+S.projectName+'-'+key}
function compileOption(key){return localStorage.getItem(optionKey(key))==='1'}
let activeCompile=null,compileSerial=0;
async function cancelBuild(job){
  if(!job||job.stopping)return;
  job.cancel=true;
  if(!job.id)return; // The POST may still be in flight.
  job.stopping=true;
  try{
    await api('POST','/api/projects/'+enc(job.project)+'/compile/'+enc(job.id)+'/cancel',null,AbortSignal.timeout(15000));
  }catch{
    job.stopping=false;
    if(job===activeCompile)showToast(currentLang==='zh'?'无法确认编译已停止，请重试。':'Could not confirm cancellation. Please retry.','warn');
  }
}
async function compile(scratch=false, onOpen=false, fromPaper=false) {
  if(['view','review'].includes(team.room()?.access))return;
  if(S.compiling)return cancelBuild(activeCompile);
  compileSerial++;
  const job=activeCompile={project:S.projectName};
  clearTimeout(S.autoCompileTimer);
  updateMode();
  const quick = bodyMode();
  modeSelect().disabled = true;
  S.compiling = true; document.dispatchEvent(new Event('compile-state'));
  const epoch=projectEpoch;
  startCompileUI();
  try {
    // An optimistic main file or engine can still roll back during a save.
    // Edits can arrive while a preference is pending, and a new setting
    // can be selected during a save. Submit only after both have settled.
    do {
      while(configPending.size&&!job.cancel&&epoch===projectEpoch)await configQueue;
      if(job.cancel||epoch!==projectEpoch)break;
      if(!fromPaper&&S.modified.size)await saveDirtyTabs();
    } while(configPending.size&&!job.cancel&&epoch===projectEpoch);
    if(epoch!==projectEpoch)return;
    if(job.cancel){
      S.compiling=false;document.dispatchEvent(new Event('compile-state'));
      setStatus(t('compile_cancelled'),'warning');
      finishCompileUI('cancelled');
      return;
    }
    const engine = quick ? "body" : document.getElementById("engine-select").value;
    if (!onOpen && !quick && !document.body.classList.contains("desk")) openLog();
    const project=S.projectName, main=S.mainFile;
    const pending=[];
    // A latexmk up-to-date run may emit only a command and a summary.
    // Keep the last completed report visible until its replacement is ready.
    const raw=document.getElementById('log-content');
    const live=!raw.childElementCount && !document.querySelector('#pdf-toolbar .issue-count:not([hidden])');
    if(fromPaper&&!treeWritable()){
      S.compiling=false;
      document.dispatchEvent(new Event('compile-state'));
      finishCompileUI('detached');
      return;
    }
    const buildRevision=paperRevision;
    paperPending=false;
    clearTimeout(paperTimer);
    const current=()=>epoch===projectEpoch && project===S.projectName && main===S.mainFile;
    setStatus(t("compiling"));
    const body = { engine, main_file: S.mainFile, use_docker: S.useDocker };
    if(fromPaper&&buildRevision)body.paper_revision=buildRevision;
    if (S.useDocker) body.docker_image = S.dockerImage;
    else Object.assign(body,{scratch:scratch===true,draft:compileOption('draft'),validate:compileOption('validate'),halt:compileOption('halt')});

    // Saves flushed above are included. Queue only edits acknowledged after submission.
    S.pendingBuild=false;
    const result = await api("POST", `/api/projects/${enc(S.projectName)}/compile`, body);
    job.id=result.compile_id;
    if(job.cancel)cancelBuild(job);
    if(epoch!==projectEpoch)return;
    S.compileId = job.id;
    const evtSource = buildStream = new EventSource(
      `/api/projects/${enc(S.projectName)}/compile/${result.compile_id}/stream`
    );

    evtSource.addEventListener("log", (e) => {
      const d = JSON.parse(e.data);
      if(!current())return;
      pending.push(d);
      if(live)appendLog(d.line, d.level);
    });

    evtSource.addEventListener("done", async (e) => {
      const d = JSON.parse(e.data);
      evtSource.close();
      // The compiler emits the raw path, including literal #, ? and % characters.
      if(d.pdf_url){
        const prefix='/api/projects/'+project+'/output/';
        if(d.pdf_url.startsWith(prefix))
          d.pdf_url='/api/projects/'+enc(project)+'/output/'+d.pdf_url.slice(prefix.length).split('/').map(enc).join('/');
      }
      if(epoch!==projectEpoch||buildStream!==evtSource)return;
      // PDF transfer and first paint can overlap slow .log and .blg requests.
      let preview;
      if(current()&&d.status==='success'&&d.pdf_url){
        S.lastScratch=scratch===true;
        setStatus(t('loading_pdf'));
        const loading=loadPDF(d.pdf_url,{preserveZoom:true,compileId:result.compile_id,current});
        loading.then(loaded=>{
          if(loaded&&current()&&paperRevision===buildRevision)paperNotice.hidden=true;
        }).catch(()=>{});
        preview={result:loading,ticket:pdfLoadId};
      }
      if(current() && d.status!=='cancelled'){
        const lines=pending.map(entry=>entry.line);
        const ranTeX=lines.some(line=>/^This is (pdfTeX|Lua|XeTeX|TeX)/.test(line));
        if(d.status==='success' && d.pdf_url){
          const controller=new AbortController();
          const timer=setTimeout(()=>controller.abort(),4000);
          try{
            const [tex,bib]=await readBuildReports(project,d.pdf_url,main,controller.signal,!ranTeX,lines);
            if(tex)lines.push(...tex.split('\n'));
            if(bib)lines.push(...bib.split('\n'));
          }catch{}finally{clearTimeout(timer)}
        }
        const unchanged=!ranTeX && d.status==='success' &&
          lines.some(line=>/Nothing to do for|All targets .*up-to-date/i.test(line)) &&
          !lines.some(line=>/^This is /.test(line));
        if(current() && lines.length && (live || !unchanged)){
          if(!live)clearLog();
          for(let i=live?pending.length:0;i<lines.length;i++)
            appendLog(lines[i],pending[i]?.level);
        }
      }
      if(epoch!==projectEpoch||buildStream!==evtSource)return;
      buildStream=null;
      S.compiling = false; document.dispatchEvent(new Event('compile-state'));
      S.compileId = null;

      if(!current()){finishCompileUI('detached');return}
      if (d.status==='success'||d.status==='error')document.dispatchEvent(new Event('compile-output-ready'));
      if (d.status === "success") {
        if(!preview)setStatus(t("compile_success"), "success");
        document.getElementById("log-status").innerHTML = `<span class="badge success">OK</span>`;
        finishCompileUI("success",preview);
      } else if (d.status === "cancelled") {
        setStatus(t("compile_cancelled"), "warning");
        document.getElementById("log-status").innerHTML = `<span class="badge warning">CANCELLED</span>`;
        finishCompileUI("cancelled");
      } else {
        setStatus(t("compile_failed"), "error");
        document.getElementById("log-status").innerHTML = `<span class="badge error">FAILED</span>`;
        finishCompileUI("failed");
      }
      if (d.status === "error") openLog();
      refreshFiles().catch(err=>{if(current())showToast(err.message,'warn')});
      refreshGit();
    });

    evtSource.onerror = () => {
      evtSource.close();
      if(epoch!==projectEpoch||buildStream!==evtSource)return;
      buildStream=null;
      S.compiling = false; document.dispatchEvent(new Event('compile-state'));
      S.compileId = null;
      finishCompileUI("failed");
      setStatus(t("connection_lost"), "error");
    };
  } catch (err) {
    if(epoch!==projectEpoch)return;
    S.compiling = false; document.dispatchEvent(new Event('compile-state'));
    S.compileId = null;
    finishCompileUI("failed");
    setStatus(`${t("compile_error")}: ${err.message}`, "error");
    if(S.modified.size)showToast(err.message,"error");
  }
}

// ══════════════════════════════════════════
// Clean
// ══════════════════════════════════════════
async function doClean() {
  if (!S.projectName) return;
  try {
    const r = await api("POST", `/api/projects/${enc(S.projectName)}/clean`);
    setStatus(t("cleaned").replace("{n}", r.count), "success");
    await refreshFiles();
  } catch (err) {
    setStatus(`Clean error: ${err.message}`, "error");
  }
}

// ══════════════════════════════════════════
// PDF Viewer
// ══════════════════════════════════════════

// A zoom or resize must not cancel a newer PDF download.
let pdfSearchTimer=null, pdfSearchPending=false, pdfIndexFailed=false;
let pdfLoadId=0, pdfNeedsLayout=false;
function releasePdfDocument() {
  resetTextLayers();
  S.pdfRenderGen++;
  const previous=S.pdfDoc;
  S.pdfDoc=null;
  S.pdfTextPages=null;
  S.pdfSearchMatches=[];
  S.pdfSearchIndex=-1;
  pdfIndexFailed=false;
  if (previous) previous.destroy().catch(() => {});
}

let previewTransfer;

// A stalled PDF.js URL reader can outlive the tab or a newer compilation.
// Fetch one complete revision, cancel superseded transfers and retry a
// broken connection once. The idle timeout resets on every received chunk.
async function downloadPreview(url,signal,notify){
  for(let attempt=0;attempt<2;attempt++){
    const idle=new AbortController();
    const requestSignal=AbortSignal.any([signal,idle.signal]);
    let timer,reader,permanent=false;
    const stop=()=>reader?.cancel().catch(()=>{});
    requestSignal.addEventListener('abort',stop,{once:true});
    const touch=()=>{
      clearTimeout(timer);
      timer=setTimeout(()=>idle.abort(),20000);
    };
    try{
      touch();
      const target=new URL(url,location.href);
      if(target.origin!==location.origin)throw Error('Invalid PDF URL');
      target.searchParams.set('t',Date.now());
      const response=await workspaceFetch(target.pathname+target.search,{
        signal:requestSignal,cache:'no-store',redirect:'error'
      });
      if(response.status!==200||response.headers.has('content-range')){
        permanent=response.status>=400&&response.status<500&&response.status!==408;
        response.body?.cancel().catch(()=>{});
        throw Error('HTTP '+response.status);
      }
      const total=response.headers.has('content-encoding')?0:Number(response.headers.get('content-length'));
      reader=response.body.getReader();
      const chunks=[];
      let bytes=0,last=0;
      for(;;){
        const {done,value}=await reader.read();
        requestSignal.throwIfAborted();
        if(done)break;
        touch();
        chunks.push(value);
        bytes+=value.byteLength;
        if(performance.now()-last>200){
          last=performance.now();
          notify(total?Math.min(100,Math.floor(100*bytes/total))+'%':(bytes/1048576).toFixed(1)+' MB');
        }
      }
      if(!bytes||(total&&bytes!==total))throw Error('Incomplete PDF');
      return await new Blob(chunks).arrayBuffer();
    }catch(error){
      if(signal.aborted||permanent||attempt)throw error;
      notify(currentLang==='zh'?'正在重试…':'Retrying…');
      await new Promise(resolve=>setTimeout(resolve,400));
    }finally{
      clearTimeout(timer);
      requestSignal.removeEventListener('abort',stop);
    }
  }
}

async function loadPDF(url, {preserveZoom=false,readerBytes,compileId,current=()=>true} = {}) {
  const container = document.getElementById("pdf-container");
  previewTransfer?.abort();
  const transfer=previewTransfer=new AbortController();
  delete container.dataset.pdfProgress;
  const id=++pdfLoadId;
  S.loadingPreview=true;updatePreviewBusy();
  const keep=preserveZoom && S.pdfPreview==="pdf" && !!S.pdfDoc;
  S.pdfPreview = "pdf";
  if (!keep) {
    releasePdfDocument();
    container.replaceChildren();
    setPdfStatus(t("loading_pdf"));
  }
  try {
    const notify=label=>{
      if(id===pdfLoadId&&!keep&&current())container.dataset.pdfProgress=t('loading_pdf')+' '+label;
    };
    const data=readerBytes || (url.startsWith('blob:')?await (await fetch(url,{signal:transfer.signal})).arrayBuffer():
      await downloadPreview(url,transfer.signal,notify));
    if(id!==pdfLoadId||!current())return false;
    delete container.dataset.pdfProgress;
    const doc=await pdfjsLib.getDocument({data,isEvalSupported:false}).promise;
    if (id!==pdfLoadId||!current()) {await doc.destroy();return false}
    // Validate page geometry before releasing a still usable preview.
    let pages,ready;
    try {
      // Render the reading page off-screen first, retaining the old canvas
      // until the replacement is ready. Other pages only need geometry.
      const n=Math.min(doc.numPages,visiblePdfPage(container)||1);
      const width=container.clientWidth-40;
      if((keep||compileId)&&width>0&&container.clientHeight&&!document.hidden){
        const page=await doc.getPage(n);
        if(id!==pdfLoadId||!current()){await doc.destroy();return false}
        const scale=width/page.getViewport({scale:1}).width*S.pdfZoom;
        const canvas=document.createElement('canvas');
        paintPdfPage(page,page.getViewport({scale}),canvas);
        ready={n,scale,canvas,hd:S.pdfRenderHD};
        [pages]=await Promise.all([pdfPages(doc),canvas.task.promise]);
      }else pages=await pdfPages(doc);
    }
    catch (err) { await doc.destroy(); throw err; }
    if (id!==pdfLoadId||!current()) {await doc.destroy();return false}
    if (keep) releasePdfDocument();
    if(!url.startsWith('blob:')&&team.room()?.access==='view')viewerBuild?.restore();
    if(compileId)S.localPreviewId=compileId;
    S.pdfUrl = url;
    S.pdfDoc = doc;
    document.dispatchEvent(new Event('preview-change'));
    if (!preserveZoom) S.pdfZoom = 1.0;
    clearPdfSearchHighlights();
    updatePdfSearchCount();
    updateZoomLabel();
    await renderPDF(pages,ready);
    if (doc===S.pdfDoc) extractPdfText().catch(() => {
      if (doc===S.pdfDoc) pdfIndexFailed=true;
    }).then(() => {
      if (doc===S.pdfDoc && !pdfSearchTimer && pdfQuery()) executePdfSearch(pdfSearchPending);
    });
    return doc===S.pdfDoc;
  } catch (err) {
    if (id!==pdfLoadId||!current()) return false;
    if (keep) {showToast(t("pdf_error"),"warn");return false}
    container.innerHTML = `<div class="pdf-placeholder">${t("pdf_error")}: ${escapeHtml(err.message)}</div>`;
    setPdfStatus(t("pdf_error"));
  } finally {
    if(previewTransfer===transfer){
      delete container.dataset.pdfProgress;
      previewTransfer=null;
    }
    if(id===pdfLoadId){S.loadingPreview=false;updatePreviewBusy();if(!S.pdfDoc)updatePdfSearchCount()}
  }
}

// Set PDF status text and toggle page nav visibility.
// When showing a status message (loading, error, etc.), hide the page nav.
// When null, hide the status text (page nav is shown separately by renderPDF).
function setPdfStatus(text) {
  const statusEl = document.getElementById("pdf-status");
  const pageNav = document.getElementById("pdf-page-nav");
  if (text) {
    statusEl.textContent = text;
    statusEl.style.display = "";
    pageNav.classList.add("hidden");
  } else {
    statusEl.style.display = "none";
    pageNav.classList.remove("hidden");
  }
}

// Page geometry is live: pages can still be loading, vary in height or be
// wider than the pane. Do not depend on canvas paint or intersection ratios.
function visiblePdfPage(container) {
  const pages = container.getElementsByClassName("pdf-page-wrapper");
  const height = container.clientHeight;
  if (!height || !pages.length) return 0;
  if (container.scrollTop <= 0) return Number(pages[0].dataset.pageNum);
  let lo = 0, hi = pages.length - 1;
  if (container.scrollTop + height >= container.scrollHeight - 1) return Number(pages[hi].dataset.pageNum);
  const center = container.getBoundingClientRect().top + container.clientTop + height / 2;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (pages[mid].getBoundingClientRect().bottom < center) lo = mid + 1;
    else hi = mid;
  }
  // When the center falls in the gutter, pick the closer edge.
  if (lo && pages[lo].getBoundingClientRect().top - center > center - pages[lo-1].getBoundingClientRect().bottom) lo--;
  return Number(pages[lo].dataset.pageNum);
}

let pdfPageEditing = false;
let pdfPageObserver;
function setupPdfPageObserver() {
  const container = document.getElementById("pdf-container");
  const input = document.getElementById("pdf-page-input");
  function update() {
    if (pdfPageEditing) return;
    const n = visiblePdfPage(container);
    if (n && input.valueAsNumber !== n) input.value = n;
  }
  if (!pdfPageObserver) {
    // Install once, before the first render finishes. Scrolling takes
    // precedence over an uncommitted page number, including trackpad scroll.
    container.addEventListener("scroll", () => {
      pdfPageEditing = false;
      update();
    }, {passive:true});
    pdfPageObserver = new ResizeObserver(() => {
      if(pdfNeedsLayout && container.clientWidth>40 && container.clientHeight) {
        pdfNeedsLayout=false;
        renderPDF();
      } else update();
    });
    pdfPageObserver.observe(container);
  }
  update();
}

function jumpToPdfPage(pageNum) {
  if (!S.pdfDoc || !Number.isInteger(pageNum)) return;
  const n = Math.max(1, Math.min(pageNum, S.pdfDoc.numPages));
  const container = document.getElementById("pdf-container");
  const page = container.querySelector(`.pdf-page-wrapper[data-page-num="${n}"]`);
  if (!page) return;
  const rect = page.getBoundingClientRect();
  container.scrollTop += rect.top - container.getBoundingClientRect().top - Math.max(0, (container.clientHeight - rect.height) / 2);
  document.getElementById("pdf-page-input").value = n;
}

// Keep the canvas as the visual page and let PDF.js position native selectable text.
let pdfTextObserver, largePages;
const activeTextLayers=new Set();
function resetTextLayers(){
  pdfTextObserver?.disconnect();largePages?.disconnect();
  for(const c of document.querySelectorAll("#pdf-container canvas")) c.task?.cancel();
  for(const layer of activeTextLayers)layer.cancel();
  activeTextLayers.clear();
}
function observePdfText(container,doc,gen,links){
  const current=()=>gen===S.pdfRenderGen&&doc===S.pdfDoc;
  const observer=new IntersectionObserver(entries=>{
    for(const {target,isIntersecting} of entries){
      if(!isIntersecting||!current())continue;
      observer.unobserve(target);
      const canvas=target.querySelector('canvas');
      doc.getPage(Number(target.dataset.pageNum)).then(async page=>{
        if(!current()||!target.isConnected)return;
        const viewport=page.getViewport({scale:Number(canvas.dataset.scale)});
        links.add(page,viewport,target);
        const text=document.createElement('div');
        text.className='pdf-text-layer';
        text.style.setProperty('--scale-factor',viewport.scale);
        const layer=new pdfjsLib.TextLayer({
          textContentSource:page.streamTextContent({disableNormalization:true}),
          container:text,viewport
        });
        // Match fractional canvas dimensions, including on Retina displays.
        text.style.width=canvas.style.width;
        text.style.height=canvas.style.height;
        // PDF.js measures each span with a canvas. Building the layer off-DOM
        // avoids forcing a style/layout pass for every text measurement.
        activeTextLayers.add(layer);
        try{
          await layer.render();
          if(current() && target.isConnected)target.append(text);
        }
        finally{activeTextLayers.delete(layer)}
      }).catch(err=>{if(current())console.warn('PDF text layer:',err.message)});
    }
  },{root:container,rootMargin:'30% 0px'});
  return observer;
}

function pdfPages(doc) {
  return Promise.all(Array.from({length:doc.numPages},(_,i)=>doc.getPage(i+1)));
}

function paintPdfPage(page,viewport,canvas){
  const dpr=S.pdfRenderHD?(window.devicePixelRatio||2):1;
  const ratio=Math.min(dpr,Math.sqrt(10000000/(viewport.width*viewport.height)));
  canvas.width=viewport.width*ratio;canvas.height=viewport.height*ratio;
  const ctx=canvas.getContext('2d');ctx.scale(ratio,ratio);
  canvas.task=page.render({canvasContext:ctx,viewport});
}

async function renderPDF(loadedPages,ready) {
  if (!S.pdfDoc || S.pdfPreview !== "pdf") return;
  const gen = ++S.pdfRenderGen;
  const doc = S.pdfDoc;
  const container = document.getElementById("pdf-container");
  // Establish all page dimensions before swapping the scroll surface. Only
  // visible pages and their neighbours need full resolution bitmap storage.
  const pages=loadedPages || await pdfPages(doc).catch(err => {
    if (doc===S.pdfDoc) throw err;
  });
  if(gen!==S.pdfRenderGen || doc!==S.pdfDoc)return;
  // Hidden panels have no useful geometry. Keep the previous pages until
  // the pane is visible again, including when the compile log is open.
  pdfNeedsLayout=container.clientWidth<=40 || !container.clientHeight;
  if(pdfNeedsLayout)return;
  const fragment=document.createDocumentFragment();
  const width=container.clientWidth-40;
  resetTextLayers();
  const links=pdfLinks(doc,pages,container,()=>gen===S.pdfRenderGen&&S.pdfDoc===doc,
    ()=>showToast(currentLang==='zh'?'未找到 PDF 引用目标':'PDF destination not found','warn'));
  pdfTextObserver=observePdfText(container,doc,gen,links);
  largePages=new IntersectionObserver(entries=>{
    for(const e of entries){
      const canvas=e.target;
      if(!e.isIntersecting){
        // A queued exit event may predate a jump straight to this page.
        if(!canvas.task)continue;
        const r=canvas.getBoundingClientRect(),pane=container.getBoundingClientRect();
        if(r.bottom>pane.top && r.top<pane.bottom)continue;
        canvas.task?.cancel();canvas.task=null;canvas.width=canvas.height=1;
      }else if(!canvas.task&&gen===S.pdfRenderGen)canvas.paint();
    }
  },{root:container,rootMargin:"20% 0px"});

  // Show page nav, hide status text
  setPdfStatus(null);
  const pageInput = document.getElementById("pdf-page-input");
  pageInput.max = doc.numPages;
  document.getElementById("pdf-page-total").textContent = `/ ${doc.numPages}`;

  for (let i = 1; i <= doc.numPages; i++) {
    const page=pages[i-1];
    const baseScale = width / page.getViewport({ scale: 1 }).width;
    const scale = baseScale * S.pdfZoom;
    const viewport = page.getViewport({ scale });
    const reuse=ready?.n===i&&ready.scale===scale&&ready.hd===S.pdfRenderHD;
    const canvas=reuse?ready.canvas:document.createElement('canvas');
    if(!reuse)canvas.width=canvas.height=1;
    canvas.style.width = viewport.width + "px";
    canvas.style.height = viewport.height + "px";
    canvas.dataset.pageNum = i;
    canvas.dataset.scale = scale;
    const wrapper=document.createElement("div");
    wrapper.className="pdf-page-wrapper";
    wrapper.dataset.pageNum=i;
    const jumpToSource = e => {
      if (e.target.closest('.pdf-link')) return;
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const pdfX = (e.clientX - rect.left) / parseFloat(canvas.dataset.scale);
      const pdfY = (e.clientY - rect.top) / parseFloat(canvas.dataset.scale);
      syncTexInverseSearch(i, pdfX, pdfY, clickedText(e));
    };
    wrapper.addEventListener("dblclick", e => {
      if (!e.ctrlKey && !e.metaKey) jumpToSource(e);
    });
    wrapper.addEventListener("click", e => {
      if ((e.ctrlKey || e.metaKey) && e.detail <= 1) jumpToSource(e);
    });
    wrapper.appendChild(canvas);
    fragment.append(wrapper);
    canvas.paint=()=>{
      paintPdfPage(page,viewport,canvas);
      canvas.task.promise.catch(e=>{if(e.name!=='RenderingCancelledException')console.warn(e.message)});
    };
    links.watch(page,viewport,wrapper);
    pdfTextObserver.observe(wrapper);
    largePages.observe(canvas);
  }
  // Sample the latest reading position, including scrolling during compilation.
  const number=visiblePdfPage(container);
  const old=number && container.querySelector(`.pdf-page-wrapper[data-page-num="${number}"]`);
  const top=container.scrollTop, left=container.scrollLeft;
  const half=container.clientHeight/2;
  const fraction=old?.offsetHeight ? (top+half-old.offsetTop)/old.offsetHeight : 0;
  container.replaceChildren(fragment);
  if(number){
    const next=container.children[Math.min(number,doc.numPages)-1];
    container.scrollTop=top===0?0:next.offsetTop+fraction*next.offsetHeight-half;
    container.scrollLeft=left;
  }
  setupPdfPageObserver();
  // Start visual work before link and search indexing, without waiting for
  // the first IntersectionObserver delivery.
  const visible=container.children[(visiblePdfPage(container)||1)-1]?.firstElementChild;
  if(visible&&!visible.task)visible.paint();
  links.prepare();
  // Re-apply search highlights after re-render (e.g. zoom change)
  if (S.pdfSearchMatches.length > 0) {
    renderPdfSearchHighlights();
  }
}

function updateZoomLabel() {
  document.getElementById("pdf-zoom-level").textContent = Math.round(S.pdfZoom * 100) + "%";
}

let navigationId = 0;
async function syncTexInverseSearch(page, x, y, text) {
  const id = ++navigationId, doc = S.pdfDoc, project = S.projectName, tab = fileNavigation;
  const current = () => id === navigationId && doc === S.pdfDoc &&
    S.pdfPreview === "pdf" && project === S.projectName;
  try {
    const lookup=()=>api("GET",
      `/api/projects/${enc(project)}/synctex?body=${syncMode()}&variant=${previewVariant()}&page=${page}&x=${x}&y=${y}`);
    const data=viewerBuild?await viewerBuild.locate('inverse',{page,x,y},lookup):await lookup();
    if (!current() || tab !== fileNavigation) return;
    if (data.file && !S.files.includes(data.file)) {
      await refreshFiles();
      if (!current() || tab !== fileNavigation) return;
    }
    if (!S.files.includes(data.file) || !Number.isInteger(data.line) || data.line < 1)
      throw Error("No matching project source");
    if (S.layoutMode === "pdf") setLayout("split");
    if (MOBILE_QUERY.matches) setMobilePane("editor");
    // A second PDF jump can target the already open tab while the first
    // one is still fetching a different file.
    await openFileAtLine(data.file, data.line, text, null, {get aborted(){return !current()}});
    if (S.currentFile !== data.file) throw Error("Source file unavailable");
  } catch {
    if (current()) showToast(currentLang === "zh"
      ? "无法定位源码，请重新编译项目后再试。"
      : "Cannot locate source. Recompile the project and try again.", "warn");
  }
}

async function syncTexForwardSearch() {
  const container = document.getElementById("pdf-container");
  const warn=(en,zh)=>showToast(currentLang==="zh"?zh:en,"warn");
  if(document.querySelector('.native-preview:not([hidden])'))
    return warn("Choose Everleaf in PDF Viewer to use navigation.","请切换为 Everleaf 内置 PDF 查看器。");
  if (!S.editorView || !S.currentFile || !S.projectName)
    return warn("Open a source file first.","请先打开源文件。");
  if (!S.pdfDoc || S.pdfPreview!=="pdf" || !container.querySelector("canvas"))
    return warn("Open the compiled PDF first.","请先打开编译后的 PDF。");
  const id=++navigationId, doc=S.pdfDoc, file=S.currentFile, project=S.projectName;
  const current=()=>id===navigationId && doc===S.pdfDoc && file===S.currentFile &&
    project===S.projectName && S.pdfPreview==="pdf";
  try {
    const lineNum=sourceLine(S.editorView);
    const lookup=()=>api("GET",
      `/api/projects/${enc(project)}/synctex/forward?body=${syncMode()}&variant=${previewVariant()}&file=${enc(file)}&line=${lineNum}`);
    const data=viewerBuild?await viewerBuild.locate('forward',{file,line:lineNum},lookup):await lookup();
    if(!current())return;
    if(S.layoutMode==="editor")setLayout("split");
    document.getElementById('log-panel').classList.remove('open');
    document.getElementById('pdf-pane').classList.remove('collapsed');
    if(MOBILE_QUERY.matches)setMobilePane("pdf");
    const canvas = container.querySelectorAll("canvas")[data.page - 1];
    if (!canvas || !Number.isFinite(data.y)) throw Error("Missing PDF location");
    const scale = parseFloat(canvas.dataset.scale);
    const cssY = data.y * scale;
    const wrapper = canvas.closest(".pdf-page-wrapper") || canvas;
    const wrapperTop = wrapper.offsetTop;
    container.scrollTop = wrapperTop + cssY - container.clientHeight / 2;
    const x=wrapper.offsetLeft+data.x*scale;
    if(x<container.scrollLeft||x>container.scrollLeft+container.clientWidth)
      container.scrollLeft=x-container.clientWidth/2;
    // Flash highlight
    const marker = document.createElement("div");
    marker.className = "synctex-highlight";
    marker.style.top = `${wrapperTop + cssY - 10}px`;
    marker.style.left = `${wrapper.offsetLeft}px`;
    marker.style.width = `${canvas.clientWidth}px`;
    container.appendChild(marker);
    setTimeout(() => marker.remove(), 1500);
  } catch (err) {
    if(current())warn("Cannot locate this line in the compiled PDF.","无法在已编译的 PDF 中定位这一行。");
  }
}

// ══════════════════════════════════════════
// PDF Search
// ══════════════════════════════════════════

// Extract text content from all pages of the current PDF document.
// Each page entry contains the page number and an array of text items
// with their position transforms. Called once after PDF loads.
async function extractPdfText() {
  const doc=S.pdfDoc;
  if (!doc) return;
  const pages = [];
  for (let i = 1; i <= doc.numPages; i++) {
    if (doc!==S.pdfDoc) return;
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    pages.push({ pageNum: i, items: content.items });
  }
  if(doc===S.pdfDoc) S.pdfTextPages = pages;
}

// Calculate CSS position and size for a text match highlight on a canvas.
// Uses pdf.js text item transforms to map PDF coordinates to canvas pixels.
function calcHighlightRect(item, charStart, charEnd, scale, viewportHeight) {
  // item.transform = [scaleX, skewY, skewX, scaleY, translateX, translateY]
  const tx = item.transform;
  const fontSize = Math.sqrt(tx[0] * tx[0] + tx[1] * tx[1]);
  const x = tx[4];
  const y = tx[5];

  // Approximate character width — use item.width / item.str.length
  const avgCharW = item.str.length > 0 ? (item.width || 0) / item.str.length : 0;
  const hlX = x + avgCharW * charStart;
  const hlW = avgCharW * (charEnd - charStart);

  // PDF coordinates have origin at bottom-left; canvas CSS has origin at top-left
  const cssX = hlX * scale;
  const cssY = (viewportHeight - y - fontSize) * scale;
  const cssW = hlW * scale;
  const cssH = fontSize * scale * 1.2; // slight padding

  return { left: cssX, top: cssY, width: cssW, height: cssH };
}

// Remove all search highlight elements from the PDF container.
function clearPdfSearchHighlights() {
  const container = document.getElementById("pdf-container");
  container.querySelectorAll(".pdf-search-highlight").forEach((el) => el.remove());
}

// Render highlight overlays for all current matches on the correct page wrappers.
function renderPdfSearchHighlights() {
  clearPdfSearchHighlights();
  const container = document.getElementById("pdf-container");

  const wrappers = new Map(Array.from(container.querySelectorAll(".pdf-page-wrapper"), el => [Number(el.dataset.pageNum), el]));
  for (let mi = 0; mi < S.pdfSearchMatches.length; mi++) {
    const match = S.pdfSearchMatches[mi];
    const wrapper = wrappers.get(match.pageNum);
    if (!wrapper) continue;
    const canvas = wrapper.querySelector("canvas");
    if (!canvas) continue;
    const scale = parseFloat(canvas.dataset.scale);
    // Get the viewport height for coordinate conversion
    const viewportHeight = parseFloat(canvas.style.height) / scale;

    for (const span of match.spannedItems) {
      const rect = calcHighlightRect(span.item, span.charStart, span.charEnd, scale, viewportHeight);
      if (rect.width <= 0) continue;
      const hl = document.createElement("div");
      hl.className = "pdf-search-highlight" + (mi === S.pdfSearchIndex ? " active" : "");
      hl.style.left = rect.left + "px";
      hl.style.top = rect.top + "px";
      hl.style.width = rect.width + "px";
      hl.style.height = rect.height + "px";
      hl.dataset.matchIndex = mi;
      wrapper.appendChild(hl);
    }
  }
}

// Update the match count display in the search bar.
function updatePdfSearchCount() {
  const countEl = document.getElementById("pdf-search-count");
  const total = S.pdfSearchMatches.length;
  if (total === 0) {
    if (!pdfQuery()) countEl.textContent = "";
    else if (!S.pdfDoc && !S.loadingPreview) countEl.textContent = t("no_pdf");
    else if (pdfIndexFailed) countEl.textContent = t("pdf_error");
    else countEl.textContent = S.pdfTextPages ? t("pdf_search_no_results") : t("pdf_search_pending");
  } else {
    countEl.textContent = t("pdf_search_count")
      .replace("{current}", S.pdfSearchIndex + 1)
      .replace("{total}", total);
  }
}

// Scroll to the currently active match in the PDF container.
function scrollToPdfMatch(index) {
  if (index < 0 || index >= S.pdfSearchMatches.length) return;
  S.pdfSearchIndex = index;
  const match = S.pdfSearchMatches[index];
  const container = document.getElementById("pdf-container");
  const wrapper = container.querySelector(`.pdf-page-wrapper[data-page-num="${match.pageNum}"]`);
  if (wrapper) {
    // Scroll so the match is visible
    const activeHl = wrapper.querySelector(`.pdf-search-highlight[data-match-index="${index}"]`);
    if (activeHl) {
      activeHl.scrollIntoView({ behavior: "smooth", block: "center" });
    } else {
      wrapper.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }
  // Update page input
  document.getElementById("pdf-page-input").value = match.pageNum;
  container.querySelectorAll(".pdf-search-highlight.active").forEach(el => el.classList.remove("active"));
  wrapper?.querySelectorAll(`.pdf-search-highlight[data-match-index="${index}"]`).forEach(el => el.classList.add("active"));
  updatePdfSearchCount();
}

function pdfQuery() {
  return document.getElementById("pdf-search-input").value.trim();
}

function executePdfSearch(jump=true) {
  clearTimeout(pdfSearchTimer);
  pdfSearchTimer=null;
  const query=pdfQuery();
  pdfSearchPending=!!query && jump && !S.pdfTextPages;
  S.pdfSearchMatches = searchPdfText(S.pdfTextPages,query);
  S.pdfSearchIndex = S.pdfSearchMatches.length > 0 ? 0 : -1;
  renderPdfSearchHighlights();
  updatePdfSearchCount();
  if (jump && S.pdfSearchIndex >= 0) {
    scrollToPdfMatch(0);
  }
}

// Navigate to the next or previous match.
function pdfSearchNext() {
  if (pdfSearchTimer || !S.pdfTextPages) return executePdfSearch();
  if (S.pdfSearchMatches.length === 0) return;
  const next = (S.pdfSearchIndex + 1) % S.pdfSearchMatches.length;
  scrollToPdfMatch(next);
}

function pdfSearchPrev() {
  if (pdfSearchTimer || !S.pdfTextPages) return executePdfSearch();
  if (S.pdfSearchMatches.length === 0) return;
  const prev = (S.pdfSearchIndex - 1 + S.pdfSearchMatches.length) % S.pdfSearchMatches.length;
  scrollToPdfMatch(prev);
}

// Open the PDF search bar and focus the input.
function openPdfSearch() {
  const bar = document.getElementById("pdf-search-bar");
  bar.classList.remove("hidden");
  const input = document.getElementById("pdf-search-input");
  input.focus();
  input.select();
}

// Close the PDF search bar and clear highlights.
function closePdfSearch() {
  clearTimeout(pdfSearchTimer);
  pdfSearchTimer=null;
  pdfSearchPending=false;
  const bar = document.getElementById("pdf-search-bar");
  bar.classList.add("hidden");
  document.getElementById("pdf-search-input").value = "";
  document.getElementById("pdf-search-count").textContent = "";
  S.pdfSearchMatches = [];
  S.pdfSearchIndex = -1;
  clearPdfSearchHighlights();
}

// ══════════════════════════════════════════
// Compile Log
// ══════════════════════════════════════════
function openLog() { if(S.layoutMode==="editor")setLayout("split"); document.getElementById("log-panel").classList.add("open"); }
function toggleLog() { if(S.layoutMode==="editor")setLayout("split"); document.getElementById("log-panel").classList.toggle("open"); }

// ══════════════════════════════════════════
// Layout Switcher
// ══════════════════════════════════════════
function setLayout(mode) {
  const sidebar          = document.getElementById("sidebar");
  const editorPane       = document.getElementById("editor-pane");
  const pdfPane          = document.getElementById("pdf-pane");
  const resizeSidebar    = document.getElementById("resize-sidebar");
  const resizePdf        = document.getElementById("resize-pdf");

  if (mode === "editor") {
    sidebar.classList.remove("collapsed");
    editorPane.classList.remove("hidden");
    pdfPane.classList.add("collapsed");
    resizeSidebar.classList.remove("hidden");
    resizePdf.classList.add("hidden");
  } else if (mode === "split") {
    sidebar.classList.remove("collapsed");
    editorPane.classList.remove("hidden");
    pdfPane.classList.remove("collapsed");
    const savedPdfW = localStorage.getItem("tinyleaf-pdf-width");
    if (savedPdfW) pdfPane.style.flex = "0 1 " + savedPdfW + "px";
    resizeSidebar.classList.remove("hidden");
    resizePdf.classList.remove("hidden");
  } else if (mode === "pdf") {
    sidebar.classList.add("collapsed");
    editorPane.classList.add("hidden");
    pdfPane.classList.remove("collapsed");
    pdfPane.style.flex = "";
    resizeSidebar.classList.add("hidden");
    resizePdf.classList.add("hidden");
  }

  document.querySelectorAll(".layout-btn").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.layout === mode);
  });

  localStorage.setItem("tinyleaf-layout", mode);
  S.layoutMode = mode;
  placeCompile();
  if (S.pdfDoc) requestAnimationFrame(() => requestAnimationFrame(() => renderPDF()));
}

function toggleSidebar() {
  const sidebar = document.getElementById("sidebar");
  const resizeSidebar = document.getElementById("resize-sidebar");
  const editorView = document.getElementById("editor-view");
  const isCollapsed = sidebar.classList.toggle("collapsed");
  resizeSidebar.classList.toggle("hidden", S.layoutMode === "pdf");
  editorView.classList.toggle("sidebar-collapsed", isCollapsed);
  localStorage.setItem("tinyleaf-sidebar-collapsed", isCollapsed ? "1" : "0");
}

async function readBuildReports(project,url,main,signal,includeTeX=true,buildLines=null){
  let path=url?.match(/^\/api\/projects\/[^/]+\/output\/([^?#]+)/)?.[1]?.replace(/\.pdf$/,'.log').replace('build/tinyleaf/','build/tinyleaf/work/');
  if(!url&&main?.toLowerCase().endsWith('.tex'))path=main.slice(0,-4).split('/').map(enc).join('/')+'.log';
  if(!path?.endsWith('.log'))return [];
  if(path.startsWith('build/draft-body/')&&!S.files.includes(decodeURIComponent(path)))
    path=path.replace('build/draft-body/','build/draft-body/work/');
  const base='/api/projects/'+enc(project)+'/files/';
  return Promise.all([includeTeX&&path,path.slice(0,-4)+'.blg'].map(async file=>{
    // At compile completion the file tree still describes the previous build.
    if(!file)return '';
    if(!S.files.includes(decodeURIComponent(file))){
      if(!buildLines)return '';
      if(file.endsWith('.blg')&&!buildLines.some(line=>/bibtex|biber|\.blg\b/i.test(line)))return '';
    }
    try{return (await api('GET',base+file,null,signal)).content}catch{return ''}
  }));
}

function clearLog() {
  document.getElementById("log-content").innerHTML = "";
  document.getElementById("log-status").innerHTML = "";
}

/**
 * Build an HTML string for a log line, turning recognized `filename:line:`
 * references into clickable `.log-link` spans. Non-matching text is HTML-escaped
 * so that characters like `<`, `>`, `&` render safely.
 *
 * Only references whose resolved path exists in `S.files` are linkified;
 * unrecognized paths fall through as plain escaped text.
 *
 * @param {string} line - Raw log line text.
 * @returns {string} HTML string safe to set as innerHTML.
 */
function buildLogLineHTML(line) {
  // Shorten internal build locations for display, keeping the original for export.
  line=line.replace(/\bbuild\/tinyleaf\//g,'build/preview/')
           .replace(/(?:\/[^/\s]+)*\/\.tinyleaf\/[^/\s]+\/tinyleaf\/body\.sh/g,'body.sh');
  // Matches -file-line-error format: ./path/file.tex:42: or /workspace/path/file.tex:42:
  // Match the full path. A suffix after a space can name a different file.
  const re = /^\s*(.+?\.(?:tex|ltx|sty|cls|bib|bbl|bst|tikz)):(\d+):/gi;
  let result = "";
  let lastIndex = 0;
  let match;
  while ((match = re.exec(line)) !== null) {
    const [full, rawPath, lineStr] = match;
    const normalizedPath = resolveLogPath(rawPath, S.mainFile, S.files);
    // Only linkify if the file is known in the current project
    if (normalizedPath) {
      // Escape and append the text segment before this match
      result += escapeHtml(line.slice(lastIndex, match.index));
      // Build the clickable span; store normalized path and line number as data attrs
      const safeFile = escapeHtml(normalizedPath);
      result += `<span class="log-link" data-file="${safeFile}" data-line="${lineStr}">${escapeHtml(full)}</span>`;
      lastIndex = match.index + full.length;
    }
  }
  // Append any remaining text after the last match
  result += escapeHtml(line.slice(lastIndex));
  return result;
}

function appendLog(line, level = "info") {
  const el = document.getElementById("log-content");
  const div = document.createElement("div");
  div.className = "log-line " + level;
  // Use innerHTML so that log-link spans are rendered; textContent on the div
  // still returns the full plain text (used by copyLog).
  div.rawLog=line;
  div.innerHTML = buildLogLineHTML(line);
  el.appendChild(div);
  if (!S.logScrollFrame) S.logScrollFrame = requestAnimationFrame(() => {
    S.logScrollFrame = 0;
    el.scrollTop = el.scrollHeight;
  });
}
function copyLog() {
  const el = document.getElementById("log-content");
  const text = [...el.querySelectorAll(".log-line")].map((l) => l.rawLog??l.textContent).join("\n");
  navigator.clipboard.writeText(text).then(() => setStatus(t("log_copied"), "success"));
}

/**
 * Set up event delegation on the compile log panel for `.log-link` clicks.
 * Delegates to openFileAtLine so the referenced file is opened and scrolled to.
 */
function setupLogClickHandler() {
  document.getElementById("log-content").addEventListener("click", (e) => {
    const link = e.target.closest(".log-link");
    if (!link) return;
    const file = link.dataset.file;
    const line = parseInt(link.dataset.line, 10);
    if (file && line) openFileAtLine(file, line);
  });
}

// ══════════════════════════════════════════
// Sidebar Tab Switching
// ══════════════════════════════════════════
function switchSidebarTab(tabName) {
  team.closePanel();
  document.querySelectorAll(".sidebar-tab").forEach((t) => {
    const on = t.dataset.tab === tabName;
    t.classList.toggle("active", on);
    t.setAttribute("aria-selected", on ? "true" : "false");
  });
  document.getElementById("sidebar-files").style.display = tabName === "files" ? "flex" : "none";
  document.getElementById("sidebar-git").style.display = tabName === "git" ? "flex" : "none";
  document.getElementById("sidebar-search").style.display = tabName === "search" ? "flex" : "none";
  document.getElementById("sidebar-outline").style.display = tabName === "outline" ? "flex" : "none";
  if (document.body.classList.contains("desk") && document.getElementById("sidebar").classList.contains("collapsed")) {
    if (S.layoutMode === "pdf") setLayout("split"); else toggleSidebar();
  }
  if (tabName === "git") refreshGit();
  if (tabName === "search") document.getElementById("project-search-input").focus();
  const paired = document.body.classList.contains("desk") && tabName === "files";
  document.getElementById("sidebar").classList.toggle("paired", paired);
  if (paired) document.getElementById("sidebar-outline").style.display = "flex";
  if (paired || tabName === "outline") renderOutline();
}

// ══════════════════════════════════════════
// Project Search
// ══════════════════════════════════════════
let searchJob, searchJump;
function cancelSearchJump(){
  searchJump?.abort();
  searchJump=null;
}
const clippedHits=new WeakMap();
function cancelProjectSearch(){
  cancelSearchJump();
  searchJob?.abort();
  searchJob=null;
  document.getElementById('search-results').replaceChildren();
  document.getElementById('search-status').textContent='';
}
async function advancedSearch(project,source,flags,signal,subset){
  const paths=subset??S.files.filter(path=>!path.split("/").some(part=>part.startsWith("."))&&!isArtifact(path)&&!/(^|\/)(build|node_modules|\.git)\/|\.(pdf|png|jpe?g|bmp|tiff?|gif|webp|zip|gz|woff2?|ttf|otf|ico|docx?|xlsx?|pptx?|mp4|mp3)$/i.test(path));
  const files=[];
  let next=0;
  async function read(){
    while(next<paths.length&&!signal.aborted){
      const path=paths[next++];
      try{
        const content=S.editors.get(path)?.view.state.doc.toString()??
          (await api('GET','/api/projects/'+enc(project)+'/files/'+enc(path),null,signal)).content;
        if(typeof content==='string')files.push([path,content]);
      }catch(err){
        // A binary upload or a concurrently removed file must not hide other matches.
        if(err.status!==400&&err.status!==404)throw err;
      }
    }
  }
  await Promise.all(Array.from({length:4},read));
  if(signal.aborted)return;
  files.sort(([a],[b])=>a.localeCompare(b));
  return new Promise((resolve,reject)=>{
    const worker=new Worker('/static/js/project-search-worker.js?v=search19');
    const stop=()=>{worker.terminate();clearTimeout(timer);signal.removeEventListener('abort',cancel)};
    const cancel=()=>{stop();resolve()};
    const timer=setTimeout(()=>{stop();reject(Error(currentLang==='zh'?'搜索超时，请简化表达式。':'Search timed out. Simplify the expression.'))},3500);
    signal.addEventListener('abort',cancel);
    worker.onerror=()=>{stop();reject(Error(currentLang==='zh'?'搜索失败':'Search failed'))};
    worker.onmessage=e=>{stop();resolve(e.data)};
    worker.postMessage({files,source,flags});
  });
}
async function projectSearch(query){
  cancelProjectSearch();
  if(!query.trim())return;
  const job=searchJob=new AbortController(),project=S.projectName;
  const status=document.getElementById('search-status');
  const active=id=>document.getElementById(id).getAttribute('aria-pressed')==='true';
  const sensitive=active('search-case-cb'),regex=active('search-regex'),word=active('search-word');
  status.textContent='…';
  try{
    let data;
    let source=regex?query:query.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
    const flags=sensitive?'gu':'giu';
    if(regex||word){
      if(regex&&word){try{new RegExp(query,'u')}catch{throw Error(currentLang==='zh'?'正则表达式无效':'Invalid regular expression')}}
      if(word)source='(?<![\\p{L}\\p{N}\\p{M}_])(?:'+source+')(?![\\p{L}\\p{N}\\p{M}_])';
      try{new RegExp(source,flags)}catch{throw Error(currentLang==='zh'?'正则表达式无效':'Invalid regular expression')}
      data=await advancedSearch(project,source,flags,job.signal);
    }else{
      data=await api('GET','/api/projects/'+enc(project)+'/search?q='+encodeURIComponent(query)+'&case='+Number(sensitive),null,job.signal);
      if(job.signal.aborted)return;
      // The server searches saved files and returns only the first 300 characters.
      // Replace those rows for live buffers and for matches outside the snippet.
      const literal=new RegExp(source,sensitive?'u':'iu');
      const refresh=new Set([...S.editors.keys()].filter(path=>S.files.includes(path)));
      for(const [path,rows] of Object.entries(data.results)){
        // A saved snippet can contain the first match but omit later ones.
        if(rows.some(row=>row.text.length>=300||!literal.test(row.text)))refresh.add(path);
      }
      if(refresh.size){
        const fresh=await advancedSearch(project,source,flags,job.signal,[...refresh]);
        if(job.signal.aborted)return;
        const results=Object.create(null);
        let total=0;
        for(const [path,rows] of [...Object.entries(fresh.results),...Object.entries(data.results).filter(([path])=>!refresh.has(path))]){
          if(total<500)results[path]=rows.slice(0,500-total);
          total+=rows.length;
        }
        data={results,total:Math.min(total,500),truncated:data.truncated||fresh.truncated||total>500};
      }
    }
    if(!job.signal.aborted&&S.projectName===project)renderSearchResults(data,query,sensitive);
  }catch(err){
    if(!job.signal.aborted){job.abort();status.textContent=err.message}
  }
}

function renderSearchResults(data, query, caseSensitive) {
  const statusEl = document.getElementById("search-status");
  const resultsEl = document.getElementById("search-results");
  const files = Object.keys(data.results);
  if (data.total === 0) {
    statusEl.textContent = t("no_results");
    resultsEl.innerHTML = "";
    return;
  }
  let summary = t("search_summary").replace("{n}", data.total).replace("{f}", files.length);
  if (data.truncated) summary += " — " + t("results_truncated").replace("{n}", 500);
  statusEl.textContent = summary;

  const flags = caseSensitive ? "gu" : "giu";
  const clipped=[];
  const highlightRe = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), flags);

  let html = "";
  for (const file of files) {
    const matches = data.results[file];
    html += `<div class="search-file-group">`;
    html += `<div class="search-file-header" data-toggle>`;
    html += `<span>${escapeHtml(file)}</span><span class="match-count">${matches.length}</span></div>`;
    html += `<div>`;
    for (const m of matches) {
      // Highlight by escaping each segment separately. Escaping first would
      // turn query characters like & " ' into entities, so the query would
      // no longer match; this keeps the highlight and stays XSS-safe.
      const parts = [];
      let last = 0;
      const ranges=m.ranges??Array.from(m.text.matchAll(highlightRe),hit=>[hit.index,hit.index+hit[0].length]);
      for (const [from,to,full] of ranges) {
        if (from > last) parts.push(escapeHtml(m.text.slice(last, from)));
        const index=full?' data-clipped="'+(clipped.push(full)-1)+'"':'';
        parts.push('<mark data-column="'+((m.offset??0)+from)+'"'+index+'>'+escapeHtml(m.text.slice(from,to))+'</mark>');
        last = to;
      }
      if (last < m.text.length) parts.push(escapeHtml(m.text.slice(last)));
      const safe = parts.join("");
      html += `<div class="search-match" data-file="${escapeHtml(file)}" data-line="${m.line}">`;
      html += `<span class="line-num">${m.line}</span><span class="line-text">${safe}</span></div>`;
    }
    html += `</div></div>`;
  }
  resultsEl.innerHTML = html;
  for(const mark of resultsEl.querySelectorAll('mark[data-clipped]')){
    clippedHits.set(mark,clipped[Number(mark.dataset.clipped)]);
  }
}

async function openFileAtLine(filePath, lineNum, text, hit, signal=hit?.signal) {
  if (filePath !== S.currentFile) await openFile(filePath,false,null,signal);
  else fileNavigation++; // Cancel an older jump still waiting on another file.
  if(signal?.aborted)return;
  // PDFs and images open in the preview pane and keep the previous editor
  // active; only jump when the requested file is the active editor tab.
  if (S.currentFile === filePath && S.editorView) {
    // Ignore the scroll events produced by this jump; the hash already points
    // at the requested line.
    S._deepLinkJumpUntil = Date.now() + 1200;
    const doc = S.editorView.state.doc;
    let pos = sourcePosition(doc, Math.min(lineNum,doc.lines), text);
    let head=pos;
    if(hit){
      const line=lineNum<=doc.lines?doc.line(lineNum):null;
      if(!line||!line.text.startsWith(hit.text,hit.column)){
        showToast(currentLang==='zh'?'搜索结果已变化，请重新搜索。':'Search result changed. Search again.','warn');
        return;
      }
      pos=line.from+hit.column;
      head=pos+hit.text.length;
    }
    S.editorView.dispatch({
      selection: { anchor: pos, head },
      effects: EditorView.scrollIntoView(pos, { y: "center" })
    });
    S.editorView.focus();
  }
}

// ══════════════════════════════════════════
// LaTeX Outline
// ══════════════════════════════════════════

/**
 * Indent levels for LaTeX sectioning commands.
 * Lower number = higher in hierarchy.
 * @type {Object<string, number>}
 */
const OUTLINE_LEVELS = {
  part: 0,
  chapter: 1,
  section: 2,
  subsection: 3,
  subsubsection: 4,
  paragraph: 5,
  subparagraph: 6,
};

/**
 * Parse LaTeX content and extract sectioning commands and \input{}/\include{} directives.
 *
 * @param {string} content - Raw LaTeX source text.
 * @param {string} sourceFile - Project-relative path of the file being parsed.
 * @returns {Array<{kind: "section"|"input", level?: number, title?: string, line: number, file: string, path?: string}>}
 *   Ordered list of sectioning entries and include directives.
 */
function parseOutline(content, sourceFile) {
  const items = [];
  // Sectioning regex: optional star, command name, optional title argument.
  // Handles \section{title}, \section*{title}, \section[short]{title}
  const sectionRe = /^\s*\\(part|chapter|section|subsection|subsubsection|paragraph|subparagraph)\*?\s*(?:\[[^\]]*\])?\{/;
  // \input{path} / \include{path} / \subfile{path}
  const inputRe = /^\s*\\(input|include|subfile)\{([^}]+)\}/;
  const lines = content.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    // Skip fully-commented lines (% not preceded by \)
    const stripped = raw.replace(/^(\s*)/, "");
    if (stripped.startsWith("%")) continue;
    // Remove inline comments before matching
    const noComment = raw.replace(/(?<!\\)%.*$/, "");
    const sm = noComment.match(sectionRe);
    if (sm) {
      const cmd = sm[1];
      // A heading can include formatting commands, images and line breaks.
      let rawTitle = "", depth = 1;
      for (let row = i; row < Math.min(lines.length, i+12) && depth; row++) {
        const chunk = row === i ? noComment.slice(sm[0].length) : lines[row].replace(/(?<!\\)%.*$/, "");
        for (let k=0; k<chunk.length; k++) {
          if (chunk[k-1] !== "\\") {
            if (chunk[k]==="{") depth++;
            if (chunk[k]==="}" && --depth===0) break;
          }
          rawTitle += chunk[k];
        }
        rawTitle += " ";
      }
      const title = document.documentElement.classList.contains('team-view')
        ? rawTitle.replace(/\s+/g,' ').trim() || cmd
        : rawTitle.replace(/\\includegraphics(?:\[[^\]]*\])?\{[^}]*\}/g,"")
        .replace(/\\(?:raisebox|hspace|vspace|label)\*?\{[^}]*\}/g,"")
        .replace(/\\[a-zA-Z]+\*?(?:\[[^\]]*\])?\s*(?=\{)/g,"")
        .replace(/[{}]/g,"").replace(/\\[,;!]|~/g," ").replace(/\\([%&#_])/g,"$1")
        .replace(/\s+/g," ").trim() || cmd;
      items.push({ kind: "section", level: OUTLINE_LEVELS[cmd], title, line: i + 1, file: sourceFile });
      continue;
    }
    const im = noComment.match(inputRe);
    if (im) {
      items.push({ kind: "input", path: im[2].trim(), line: i + 1, file: sourceFile });
    }
  }
  return items;
}

/**
 * Resolve a LaTeX \input{} path relative to the file that contains the directive.
 * Adds a `.tex` extension when missing and normalizes `./` and `../` segments.
 *
 * @param {string} rawPath - Argument of \input / \include / \subfile.
 * @param {string} sourceFile - Project-relative path of the file containing the directive.
 * @returns {string} Project-relative resolved path.
 */
function resolveInputPath(rawPath, sourceFile) {
  let p = rawPath.trim();
  if (!/\.[a-zA-Z]+$/.test(p)) p += ".tex";
  // Strip leading ./
  p = p.replace(/^\.\//, "");
  // If absolute-ish (starts with /), drop the leading slash and treat as project root
  if (p.startsWith("/")) return p.replace(/^\/+/, "");
  // Resolve relative to sourceFile's directory
  const dir = sourceFile.includes("/") ? sourceFile.slice(0, sourceFile.lastIndexOf("/")) : "";
  const parts = (dir ? dir.split("/") : []).concat(p.split("/"));
  const out = [];
  for (const seg of parts) {
    if (seg === "" || seg === ".") continue;
    if (seg === "..") { out.pop(); continue; }
    out.push(seg);
  }
  return out.join("/");
}

/**
 * Recursively expand an outline by following \input{} / \include{} directives.
 *
 * @param {string} rootFile - Project-relative path of the starting file.
 * @param {string} rootContent - Source of the starting file.
 * @param {Set<string>} seen - Files already visited (cycle guard, mutated).
 * @param {number} depth - Current recursion depth (capped at 6 to avoid runaway).
 * @returns {Promise<Array<{level: number, title: string, line: number, file: string}>>}
 */
async function expandOutline(rootFile, rootContent, seen, depth) {
  if (depth > 6) return [];
  if (seen.has(rootFile)) return [];
  seen.add(rootFile);
  const result = [];
  const items = parseOutline(rootContent, rootFile);
  for (const it of items) {
    if (it.kind === "section") {
      result.push({ level: it.level, title: it.title, line: it.line, file: it.file });
    } else if (it.kind === "input") {
      const resolved = resolveInputPath(it.path, rootFile);
      // Only follow inputs that exist in the project file list (avoid 404 noise).
      if (!S.files || !S.files.includes(resolved)) continue;
      try {
        const data = await api("GET", `/api/projects/${enc(S.projectName)}/files/${enc(resolved)}`);
        const sub = await expandOutline(resolved, data.content, seen, depth + 1);
        for (const s of sub) result.push(s);
      } catch {
        // Skip files that fail to load
      }
    }
  }
  return result;
}

/**
 * Render the outline tree for the currently open file.
 * Reads content from the live editor if available, otherwise fetches from API.
 */
async function renderOutline() {
  const statusEl = document.getElementById("outline-status");
  const treeEl = document.getElementById("outline-tree");

  if (!S.currentFile || !S.projectName) {
    statusEl.textContent = t("outline_no_file");
    treeEl.innerHTML = "";
    return;
  }
  if (!S.currentFile.toLowerCase().endsWith(".tex")) {
    statusEl.textContent = t("outline_no_file");
    treeEl.innerHTML = "";
    return;
  }

  // Prefer the project's main file as the outline root so the full document
  // structure stays visible no matter which included file the user is editing
  // (matches Overleaf behaviour). Fall back to the current file otherwise.
  const rootFile = (S.mainFile && S.files && S.files.includes(S.mainFile))
    ? S.mainFile
    : S.currentFile;

  let rootContent;
  if (rootFile === S.currentFile && S.editorView) {
    // Live buffer for the file in the editor — reflects unsaved edits.
    rootContent = S.editorView.state.doc.toString();
  } else {
    try {
      const data = await api("GET", `/api/projects/${enc(S.projectName)}/files/${enc(rootFile)}`);
      rootContent = data.content;
    } catch (err) {
      statusEl.textContent = err.message;
      treeEl.innerHTML = "";
      return;
    }
  }

  // Expand \input{}/\include{} recursively so the outline reflects the
  // whole document, not just the file currently in the editor.
  const items = await expandOutline(rootFile, rootContent, new Set(), 0);
  if (items.length === 0) {
    statusEl.textContent = t("outline_no_sections");
    treeEl.innerHTML = "";
    return;
  }

  statusEl.textContent = "";

  // Compute indent relative to the minimum level present so shallow trees
  // (e.g., only \section and \subsection) still start at indent 0.
  const minLevel = items.reduce((m, it) => Math.min(m, it.level), Infinity);
  const reader=document.documentElement.classList.contains('team-view');
  const INDENT_PX = reader?24:14;

  let html = "";
  for (const [idx,item] of items.entries()) {
    const branch = items[idx+1]?.level > item.level;
    const indent = (item.level - minLevel) * INDENT_PX;
    const guides=reader?Array.from({length:item.level-minLevel},(_,n)=>
      '<i class="outline-guide" style="left:'+(19+n*INDENT_PX)+'px"></i>').join(''):'';
    const fileAttr = escapeHtml(item.file);
    // Only show a file tag when the section comes from a different file than
    // the one currently being edited — keeps the outline visually clean.
    const fileTag = item.file === S.currentFile
      ? ""
      : `<span class="outline-filetag">${escapeHtml(item.file.split("/").pop())}</span>`;
    html += `<div class="outline-item" data-level="\${item.level}" data-line="${item.line}" data-file="${fileAttr}" style="padding-left:${10 + indent}px" title="${escapeHtml(item.title)} (${escapeHtml(item.file)}:${item.line})">`;
    html += guides;
    html += branch ? '<button class="section-fold" aria-label="Toggle subsections" aria-expanded="true"></button>' : '<span class="section-dot"></span>';
    html += `<span class="outline-label">${escapeHtml(item.title)}</span>`;
    html += fileTag;
    html += `<span class="outline-linenum">${item.line}</span>`;
    html += `</div>`;
  }
  treeEl.innerHTML = html;

  const collapsed = S.foldedSections ||= new Set();
  function showBranches() {
    let hiddenBelow = Infinity;
    for (const row of treeEl.children) {
      const level = Number(row.dataset.level);
      row.hidden = level > hiddenBelow;
      const arrow = row.querySelector(".section-fold");
      const folded = arrow && collapsed.has(row.title);
      if (arrow) arrow.setAttribute("aria-expanded", String(!folded));
      if (!row.hidden) hiddenBelow = folded ? level : Infinity;
    }
  }
  showBranches();
  for (const arrow of treeEl.querySelectorAll(".section-fold")) {
    arrow.onclick = e => {
      e.stopPropagation();
      const key = arrow.parentElement.title;
      if (collapsed.has(key)) collapsed.delete(key); else collapsed.add(key);
      showBranches();
    };
  }
  // Attach click handlers — navigate cross-file when needed.
  treeEl.querySelectorAll(".outline-item").forEach((el) => {
    el.onclick = async () => {
      const lineNum = parseInt(el.dataset.line, 10);
      const filePath = el.dataset.file;
      if (filePath && filePath !== S.currentFile) {
        await openFile(filePath);
      }
      if(!filePath||filePath===S.currentFile)jumpToOutlineLine(lineNum);
    };
  });

  // Highlight the section containing the current cursor
  highlightOutlineActive();
}

/**
 * Jump the editor to the given 1-based line number in the current file.
 *
 * @param {number} lineNum - 1-based line number to scroll to.
 */
function jumpToOutlineLine(lineNum) {
  if (!S.editorView) return;
  const totalLines = S.editorView.state.doc.lines;
  const clampedLine = Math.min(Math.max(lineNum, 1), totalLines);
  const line = S.editorView.state.doc.line(clampedLine);
  S.editorView.dispatch({
    selection: { anchor: line.from },
    effects: EditorView.scrollIntoView(line.from, { y: "center" }),
  });
  S.editorView.focus();
  highlightOutlineActive();
}

/**
 * Mark the outline item whose section the editor cursor is currently inside.
 * The active item is the last one whose line number is ≤ the cursor line.
 */
function highlightOutlineActive() {
  if (!S.editorView) return;
  const cursorLine = S.editorView.state.doc.lineAt(
    S.editorView.state.selection.main.head
  ).number;
  const items = document.querySelectorAll("#outline-tree .outline-item");
  let activeEl = null;
  items.forEach((el) => {
    el.classList.remove("active");
    // Only items from the currently open file are candidates for cursor-based highlight.
    if (el.dataset.file && el.dataset.file !== S.currentFile) return;
    const ln = parseInt(el.dataset.line, 10);
    if (ln <= cursorLine) activeEl = el;
  });
  if (activeEl) activeEl.classList.add("active");
}

/** Debounce timer for outline refresh triggered by editor changes. */
let _outlineRefreshTimer = null;

/**
 * Schedule a deferred outline refresh (debounced at 500 ms).
 * Called on document edits so the outline stays in sync without live-parsing on every keystroke.
 */
function scheduleOutlineRefresh() {
  if (document.getElementById("sidebar-outline").style.display === "none") return;
  clearTimeout(_outlineRefreshTimer);
  _outlineRefreshTimer = setTimeout(() => renderOutline(), 500);
}

// ══════════════════════════════════════════
// Git
// ══════════════════════════════════════════
const gitStatusOrder=responseOrder();
let committingEpoch;
async function refreshGit() {
  const epoch=projectEpoch,accept=gitStatusOrder();
  if(team.room())return;
  try {
    // include_artifacts=1 returns both halves; the client groups them so the
    // commit can opt in explicitly (allow_artifacts) and never stages by
    // accident.
    const st = await api("GET",
      `/api/projects/${enc(S.projectName)}/git/status?include_artifacts=1`);
    if(epoch!==projectEpoch||team.room()||!accept())return;
    S.gitEnabled=!!st.git;
    if(!st.git){
      S.gitFiles=[];
      document.getElementById('git-files').replaceChildren();
      document.getElementById('git-branch').textContent='';
      return;
    }
    document.getElementById("git-branch").textContent =
      `${st.branch || "???"}` +
      (st.ahead ? ` \u2191${st.ahead}` : "") +
      (st.behind ? ` \u2193${st.behind}` : "");

    S.gitFiles = st.files || [];
    const sources = S.gitFiles.filter((f) => !isArtifact(f.path));
    const artifacts = S.gitFiles.filter((f) => isArtifact(f.path));

    const fd = document.getElementById("git-files");
    const unchecked=new Set([...fd.querySelectorAll(':scope > .git-file input:not(:checked)')].map(cb=>cb.dataset.path));
    // Legacy diff view (sidebar widget) — keep hidden
    const legacyDiffView = document.getElementById("git-diff-view");
    fd.innerHTML = "";
    legacyDiffView.style.display = "none";
    legacyDiffView.innerHTML = "";

    if (S.gitFiles.length === 0) {
      fd.innerHTML = `<div style="padding:6px 14px;font-size:12px;color:var(--text-dim)">${t("no_changes")}</div>`;
      return;
    }

    for (const f of sources) fd.appendChild(_gitFileRow(f, !unchecked.has(f.path)));
    if (artifacts.length > 0) fd.appendChild(_gitArtifactGroup(artifacts));
  } catch { /* git not available */ }
}

/** Build one git change row with a checkbox. */
function _gitFileRow(f, checked) {
  const cls = f.status === "??" ? "U" : f.status.includes("D") ? "D" : f.status.includes("A") ? "A" : "M";
  const div = document.createElement("div");
  div.className = "git-file";
  div.dataset.path = f.path;
  const cb = document.createElement("input");
  cb.type = "checkbox";
  cb.checked = checked;
  cb.dataset.path = f.path;
  div.appendChild(cb);
  const statusSpan = document.createElement("span");
  statusSpan.className = `git-status ${cls}`;
  statusSpan.textContent = cls;
  div.appendChild(statusSpan);
  const nameSpan = document.createElement("span");
  nameSpan.className = "git-file-name";
  nameSpan.textContent = f.path;
  nameSpan.title = f.path;
  div.appendChild(nameSpan);
  nameSpan.onclick = () => showGitDiff(f.path, div);
  return div;
}

/**
 * Build the collapsed build-artifact group. Artifact rows are disabled until
 * the group checkbox is explicitly ticked, which is also what makes doCommit
 * send `allow_artifacts: true`.
 */
function _gitArtifactGroup(artifacts) {
  const group = document.createElement("div");
  group.className = "git-artifacts";
  group.dataset.testid = "git-artifacts-group";

  const header = document.createElement("div");
  header.className = "git-artifacts-header";

  const disclose = document.createElement("button");
  disclose.type = "button";
  disclose.className = "git-artifacts-disclose";
  disclose.setAttribute("aria-expanded", "false");
  disclose.setAttribute("aria-controls", "git-artifacts-list");
  disclose.setAttribute("aria-label", t("build_artifacts"));
  disclose.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>';
  header.appendChild(disclose);

  const include = document.createElement("input");
  include.type = "checkbox";
  include.id = "git-artifacts-toggle";
  include.dataset.testid = "git-artifacts-toggle";
  header.appendChild(include);

  const label = document.createElement("label");
  label.htmlFor = "git-artifacts-toggle";
  label.textContent = `${t("build_artifacts")} (${artifacts.length})`;
  header.appendChild(label);
  group.appendChild(header);

  const list = document.createElement("div");
  list.id = "git-artifacts-list";
  list.className = "git-artifacts-list";
  list.hidden = true;
  for (const f of artifacts) {
    const row = _gitFileRow(f, false);
    row.querySelector("input").disabled = true;
    list.appendChild(row);
  }
  group.appendChild(list);

  const setOpen = (open) => {
    list.hidden = !open;
    disclose.setAttribute("aria-expanded", open ? "true" : "false");
    disclose.classList.toggle("open", open);
  };
  disclose.onclick = () => setOpen(list.hidden);
  include.onchange = () => {
    list.querySelectorAll("input[type=checkbox]").forEach((cb) => {
      cb.disabled = !include.checked;
      cb.checked = include.checked;
    });
    if (include.checked) setOpen(true);
    else setOpen(false);
  };
  return group;
}

/**
 * Offer to add the artifact patterns to .gitignore and stop tracking any
 * tracked artifacts. Runs a dry run first and shows exactly what would change.
 */
async function ignoreArtifacts() {
  if (!S.projectName) return;
  let dry;
  try {
    dry = await api("POST",
      `/api/projects/${enc(S.projectName)}/git/ignore-artifacts`,
      { dry_run: true, untrack: true });
  } catch (err) {
    setStatus(err.message, "error");
    return;
  }
  const added = dry.gitignore?.added || [];
  const removed = dry.removed_from_index || [];
  if (added.length === 0 && removed.length === 0) {
    setStatus(t("ignore_none"), "info");
    showToast(t("ignore_none"), "info");
    return;
  }
  const preview = (items) => {
    const shown = items.slice(0, 12).map((item) => `<div>${escapeHtml(item)}</div>`).join("");
    const more = items.length > 12 ? `<div>…</div>` : "";
    return `<div class="ignore-preview">${shown}${more}</div>`;
  };
  const summary = t("ignore_confirm")
    .replace("{added}", String(added.length))
    .replace("{removed}", String(removed.length));
  showModal(t("stop_tracking_artifacts"),
    `<p style="margin-bottom:10px">${escapeHtml(summary)}</p>`
    + (added.length ? preview(added) : "")
    + (removed.length ? preview(removed) : ""),
    [
      { label: t("cancel"), action: closeModal },
      { label: t("apply"), primary: true, action: async () => {
        try {
          const r = await api("POST",
            `/api/projects/${enc(S.projectName)}/git/ignore-artifacts`,
            { dry_run: false, untrack: true });
          closeModal();
          const count = (r.removed_from_index || []).length;
          const msg = t("ignore_done").replace("{removed}", String(count));
          if (r.failed?.length) {
            setStatus(`${msg} · ${r.failed.length} failed`, "warning");
          } else {
            setStatus(msg, "success");
            showToast(msg, "success");
          }
          refreshGit();
        } catch (err) {
          setStatus(err.message, "error");
        }
      } },
    ]);
}

/** Uncheck the artifact group and re-check every source row. */
function selectGitSourcesOnly() {
  document.querySelectorAll("#git-files > .git-file input[type=checkbox]").forEach((cb) => {
    cb.checked = true;
  });
  const include = document.getElementById("git-artifacts-toggle");
  if (include) {
    include.checked = false;
    include.dispatchEvent(new Event("change"));
  }
  setStatus(t("sources_only"), "info");
}

// ── Diff pane helpers ──
let diffRequest=0,gitLogRequest=0,diffCommit=null;

/** Open the diff pane in the editor area, hiding the editor container. */
function _openDiffPane() {
  document.getElementById("editor-container").style.display = "none";
  document.getElementById("diff-pane").classList.add("open");
}

/** Close the diff pane and restore the editor container. */
function closeDiffPane() {
  diffRequest++;diffCommit=null;
  document.getElementById("diff-content").replaceChildren();
  document.getElementById("diff-pane").classList.remove("open");
  document.getElementById("editor-container").style.display = "";
  document.querySelectorAll("#git-files .git-file").forEach((el) => el.classList.remove("active"));
  S._diffFilePath = null;
  // Ask CodeMirror to re-measure layout after the container becomes visible.
  if (S.editorView) S.editorView.requestMeasure();
}

/**
 * Render a unified-diff string into a table with old/new line numbers.
 *
 * @param {string} diffText  Raw unified diff text.
 * @param {HTMLElement} container  Element to append rendered rows into.
 */
function _renderDiffText(diffText, container) {
  if (!diffText || !diffText.trim()) return false;

  const table = document.createElement("table");
  table.className = "diff-table";

  const colgroup = document.createElement("colgroup");
  colgroup.innerHTML = '<col class="ln-old"><col class="ln-new"><col class="code">';
  table.appendChild(colgroup);

  const tbody = document.createElement("tbody");
  table.appendChild(tbody);

  const hunkRe = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/;
  let oldLine = 0, newLine = 0, inHunk = false;
  let hasContent = false;

  for (const rawLine of diffText.split("\n")) {
    // Inside a hunk, "--- " and "+++ " can be literal source changes.
    if(!rawLine)continue;
    if(rawLine.startsWith("diff --git "))inHunk=false;
    if(!inHunk&&/^(?:--- |\+\+\+ |index )/.test(rawLine))continue;
    const tr = document.createElement("tr");
    const tdOld = document.createElement("td");
    tdOld.className = "diff-ln";
    const tdNew = document.createElement("td");
    tdNew.className = "diff-ln";
    const tdCode = document.createElement("td");
    tdCode.className = "diff-code";

    const hunkMatch = rawLine.match(hunkRe);
    if (hunkMatch) {
      inHunk=true;
      oldLine = parseInt(hunkMatch[1], 10);
      newLine = parseInt(hunkMatch[2], 10);
      tr.className = "diff-row-hunk";
      tdOld.textContent = "";
      tdNew.textContent = "";
      tdCode.textContent = rawLine;
      hasContent = true;
    } else if (!inHunk || rawLine.startsWith("\\")) {
      // Metadata (including binary diffs and renames) has no source line numbers.
      tr.className = rawLine.startsWith("diff --git ") ? "diff-row-hunk" : "diff-row-ctx";
      tdCode.textContent = rawLine;
      hasContent = true;
    } else if (rawLine.startsWith("+")) {
      tr.className = "diff-row-add";
      tdOld.textContent = "";
      tdNew.textContent = newLine++;
      tdCode.textContent = rawLine;
      hasContent = true;
    } else if (rawLine.startsWith("-")) {
      tr.className = "diff-row-del";
      tdOld.textContent = oldLine++;
      tdNew.textContent = "";
      tdCode.textContent = rawLine;
      hasContent = true;
    } else {
      tr.className = "diff-row-ctx";
      tdOld.textContent = oldLine > 0 ? oldLine++ : "";
      tdNew.textContent = newLine > 0 ? newLine++ : "";
      tdCode.textContent = rawLine;
    }

    tr.appendChild(tdOld);
    tr.appendChild(tdNew);
    tr.appendChild(tdCode);
    tbody.appendChild(tr);
  }

  if (hasContent) container.appendChild(table);
  return hasContent;
}

async function showGitDiff(filePath, activeEl) {
  document.querySelectorAll("#git-files .git-file").forEach((el) => el.classList.remove("active"));
  if (activeEl) activeEl.classList.add("active");

  const request=++diffRequest;
  diffCommit=null;
  S._diffFilePath = filePath;
  document.getElementById("diff-title").textContent = filePath;

  const content = document.getElementById("diff-content");
  content.innerHTML = `<div class="diff-no-changes" style="color:var(--text-dim)">${t("loading")}…</div>`;
  _openDiffPane();

  try {
    const resp = await workspaceFetch(
      `/api/projects/${enc(S.projectName)}/git/diff/${enc(filePath)}?format=json`
    );
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const data = await resp.json();
    if(request!==diffRequest)return;

    content.innerHTML = "";

    const hasBoth = data.staged && data.unstaged;
    const hasAny = (data.staged && data.staged.trim()) || (data.unstaged && data.unstaged.trim());

    if (!hasAny) {
      content.innerHTML = `<div class="diff-no-changes">${t("diff_no_changes")}</div>`;
      return;
    }

    // Render unstaged section.
    if (data.unstaged && data.unstaged.trim()) {
      if (hasBoth) {
        const hdr = document.createElement("div");
        hdr.className = "diff-section-header";
        hdr.textContent = t("diff_unstaged");
        content.appendChild(hdr);
      }
      _renderDiffText(data.unstaged, content);
    }

    // Render staged section.
    if (data.staged && data.staged.trim()) {
      if (hasBoth) {
        const hdr = document.createElement("div");
        hdr.className = "diff-section-header";
        hdr.textContent = t("diff_staged");
        content.appendChild(hdr);
      }
      _renderDiffText(data.staged, content);
    }

    // Handle pseudo-diff for untracked files: only the unstaged section.
    // If nothing rendered at all (e.g. truly empty), show friendly message.
    if (!content.querySelector("table, .diff-no-changes")) {
      content.innerHTML = `<div class="diff-no-changes">${t("diff_no_changes")}</div>`;
    }
  } catch {
    if(request!==diffRequest)return;
    content.innerHTML = `<div class="diff-no-changes" style="color:var(--red)">Failed to load diff</div>`;
  }
}

async function doCommit() {
  const epoch=projectEpoch,project=S.projectName;
  if(treeBusy||committingEpoch===epoch||team.room()||!S.gitEnabled)return;
  // Only change rows carry a path; the artifact-group checkbox has none.
  const checkboxes = document.querySelectorAll("#git-files .git-file input[type=checkbox]");
  const selectedFiles = [...checkboxes]
    .filter((cb) => cb.checked && !cb.disabled && cb.dataset.path)
    .map((cb) => cb.dataset.path);
  const includesArtifacts = selectedFiles.some((path) => isArtifact(path));

  if (selectedFiles.length === 0) {
    setStatus(t("no_files_selected"), "warning");
    return;
  }

  const msgEl = document.getElementById("git-commit-msg");
  const msg = msgEl ? msgEl.value.trim() : "";
  if (!msg) {
    // Switch to git tab and focus the textarea
    switchSidebarTab("git");
    setTimeout(() => { msgEl?.focus(); }, 50);
    setStatus(t("commit_message"), "warning");
    return;
  }

  const payload = {
    message: msg,
    files: selectedFiles,
  };
  // Artifacts travel only after an explicit opt-in; the backend rejects them
  // otherwise with a 400 artifacts_not_allowed envelope.
  if (includesArtifacts) payload.allow_artifacts = true;
  const button=document.getElementById('btn-git-commit-selected');
  committingEpoch=epoch;button.disabled=true;
  try {
    await saveDirtyTabs();
    if(epoch!==projectEpoch||team.room()||!S.gitEnabled)return;
    const r = await api("POST", `/api/projects/${enc(project)}/git/commit`, payload);
    if(epoch!==projectEpoch)return;
    setStatus(r.success ? t("committed") : r.message, r.success ? "success" : "error");
    if (r.success && msgEl?.value.trim()===msg) msgEl.value = "";
    refreshGit();
  } catch (err) {
    if(epoch!==projectEpoch)return;
    if (err.code === "artifacts_not_allowed") {
      const paths = err.detail?.paths || [];
      const detail = paths.length ? `: ${paths.join(", ")}` : "";
      setStatus(`${t("commit_artifacts_blocked")}${detail}`, "error");
    } else {
      setStatus(err.message, "error");
    }
  } finally {
    if(committingEpoch===epoch){committingEpoch=undefined;button.disabled=false}
  }
}

async function doPush() {
  setStatus(t("pushing"));
  const r = await api("POST", `/api/projects/${enc(S.projectName)}/git/push`);
  setStatus(r.success ? t("pushed") : r.message, r.success ? "success" : "error");
  refreshGit();
}

// ── Branch selector ──

let _branchDropdownCloser = null;

async function loadBranches() {
  try {
    return await api("GET", `/api/projects/${enc(S.projectName)}/git/branches`);
  } catch { return { current: "", local: [], remote: [] }; }
}

function toggleBranchDropdown() {
  const dd = document.getElementById("git-branch-dropdown");
  if (dd.style.display === "none") {
    showBranchDropdown();
  } else {
    dd.style.display = "none";
    if (_branchDropdownCloser) {
      document.removeEventListener("click", _branchDropdownCloser);
      _branchDropdownCloser = null;
    }
  }
}

async function showBranchDropdown() {
  const dd = document.getElementById("git-branch-dropdown");
  const list = document.getElementById("git-branch-list");
  dd.style.display = "block";
  list.innerHTML = `<div style="padding:8px 12px;font-size:12px;color:var(--text-dim)">${t("loading")}</div>`;

  const epoch=projectEpoch;
  const branches = await loadBranches();
  if(epoch!==projectEpoch||dd.style.display==="none")return;
  list.innerHTML = "";

  // Local branches
  if (branches.local.length > 0) {
    const label = document.createElement("div");
    label.className = "git-branch-section-label";
    label.textContent = t("local_branches");
    list.appendChild(label);

    for (const b of branches.local) {
      const item = document.createElement("div");
      item.className = "git-branch-item" + (b === branches.current ? " current" : "");

      const nameSpan = document.createElement("span");
      nameSpan.className = "branch-name";
      nameSpan.textContent = b;
      item.appendChild(nameSpan);

      if (b !== branches.current) {
        const wt = document.createElement("span");
        wt.className = "branch-worktree";
        wt.textContent = "⧉";
        wt.title = t("open_as_worktree");
        wt.onclick = (e) => {
          e.stopPropagation();
          dd.style.display = "none";
          openAsWorktree(b);
        };
        item.appendChild(wt);

        const del = document.createElement("span");
        del.className = "branch-delete";
        del.textContent = "✕";
        del.title = t("delete_branch");
        del.onclick = (e) => { e.stopPropagation(); deleteBranch(b); };
        item.appendChild(del);

        item.onclick = () => switchBranch(b,epoch);
      }
      list.appendChild(item);
    }
  }

  // Remote branches
  if (branches.remote.length > 0) {
    const label = document.createElement("div");
    label.className = "git-branch-section-label";
    label.textContent = t("remote_branches");
    list.appendChild(label);

    for (const b of branches.remote) {
      const item = document.createElement("div");
      item.className = "git-branch-item";
      const nameSpan = document.createElement("span");
      nameSpan.className = "branch-name";
      nameSpan.textContent = b;
      nameSpan.style.color = "var(--text-dim)";
      item.appendChild(nameSpan);
      // Extract local name from remote ref (e.g., "origin/feature" → "feature")
      const localName = b.includes("/") ? b.substring(b.indexOf("/") + 1) : b;
      item.style.cursor = "pointer";
      item.onclick = () => switchBranch(localName,epoch);
      list.appendChild(item);
    }
  }

  // Close on outside click
  if (_branchDropdownCloser) {
    document.removeEventListener("click", _branchDropdownCloser);
  }
  const closer = (e) => {
    if (!document.getElementById("git-branch-selector").contains(e.target)) {
      dd.style.display = "none";
      document.removeEventListener("click", closer);
      _branchDropdownCloser = null;
    }
  };
  _branchDropdownCloser = closer;
  setTimeout(() => document.addEventListener("click", closer), 0);
}

async function switchBranch(branch,epoch) {
  document.getElementById("git-branch-dropdown").style.display = "none";
  if(epoch!==projectEpoch||treeBusy||team.room())return;
  try {
    await saveDirtyTabs();
    if(epoch!==projectEpoch)return;
    const st=await api("GET",`/api/projects/${enc(S.projectName)}/git/status?include_artifacts=1`,null,AbortSignal.timeout(15000));
    if(epoch!==projectEpoch||team.room())return;
    if(st.files?.length)return showDirtyDialog(branch,epoch);
    await changeCheckout(epoch,'branches/switch',{branch});
  }catch(e){if(epoch===projectEpoch)setStatus(e.message,'error')}
}

// A checkout replaces the entire working tree, including background tabs.
// Keep drafts until success and never reuse editor buffers from the old tree.
async function changeCheckout(epoch,operation,body,{stash=false,discard=false}={}){
  if(epoch!==projectEpoch||treeBusy||team.room()||committingEpoch===epoch)return;
  const project=S.projectName,app=document.getElementById('app');
  const base='/api/projects/'+enc(project)+'/git/';
  const dirty=[...S.modified].filter(file=>S.autoSaveTimers.has(file));
  const signal=AbortSignal.timeout(60000);
  let changed=false,destination=project;
  treeBusy=app.inert=true;
  try{
    if(discard){
      for(const file of dirty)clearTimeout(S.autoSaveTimers.get(file));
    }else if(S.modified.size){
      setStatus(t('unsaved_changes'),'warning');return;
    }
    if(stash){
      setStatus(t('stashing'));
      const result=await api('POST',base+'stash',null,signal);
      if(!result.success)throw Error(result.message);
      changed=true;
    }
    if(epoch!==projectEpoch||team.room())return;
    setStatus(t(operation==='worktrees/switch'?'worktree_switching':'switching'));
    const result=await api('POST',base+operation,body,signal);
    if(!result.success)throw Error(result.message);
    if(epoch!==projectEpoch)return;
    changed=true;
    if(operation==='worktrees/switch')destination=(result.path||body.path).split('/').filter(Boolean).at(-1);
    if(discard)S.modified.clear();
  }catch(e){
    if(epoch===projectEpoch)setStatus(e.message,'error');
  }finally{
    treeBusy=app.inert=false;
    if(epoch===projectEpoch){
      if(discard&&!changed)for(const file of dirty)if(S.modified.has(file))scheduleAutoSave(file);
      if(changed&&!S.modified.size){
        try{await openProject(destination)}catch(e){showToast(e.message,'error')}
      }
    }
  }
}

function showDirtyDialog(targetBranch,epoch) {
  const { dialog, close } = openDialog();
  dialog.innerHTML = `
    <h3>${t("dirty_working_tree")}</h3>
    <p>${t("dirty_working_tree_desc")}</p>
    <div class="git-dialog-buttons">
      <button class="sm" id="dirty-cancel">${t("cancel")}</button>
      <button class="sm" id="dirty-discard">${t("dirty_discard_and_switch")}</button>
      <button class="sm primary" id="dirty-stash">${t("dirty_stash_and_switch")}</button>
    </div>
  `;

  document.getElementById("dirty-cancel").onclick = close;

  document.getElementById("dirty-discard").onclick = async () => {
    close();
    await changeCheckout(epoch,'branches/switch',{branch:targetBranch,force:true});
  };

  document.getElementById("dirty-stash").onclick = async () => {
    close();
    await changeCheckout(epoch,'branches/switch',{branch:targetBranch},{stash:true});
  };
}

async function createBranchDialog() {
  const epoch=projectEpoch;
  document.getElementById("git-branch-dropdown").style.display = "none";

  const { dialog, close } = openDialog();
  dialog.innerHTML = `
    <h3>${t("create_branch")}</h3>
    <div style="margin-bottom:12px">
      <label style="font-size:12px;color:var(--text-dim);display:block;margin-bottom:4px">${t("branch_name")}</label>
      <input type="text" id="new-branch-name" style="width:100%;padding:6px 8px;border:1px solid var(--border);border-radius:4px;background:var(--bg);color:var(--text);font-size:13px;box-sizing:border-box" />
    </div>
    <div style="margin-bottom:16px">
      <label style="font-size:12px;color:var(--text-dim);display:block;margin-bottom:4px">${t("start_point")}</label>
      <input type="text" id="new-branch-start" style="width:100%;padding:6px 8px;border:1px solid var(--border);border-radius:4px;background:var(--bg);color:var(--text);font-size:13px;box-sizing:border-box" placeholder="HEAD" />
    </div>
    <div class="git-dialog-buttons">
      <button class="sm" id="create-branch-cancel">${t("cancel")}</button>
      <button class="sm primary" id="create-branch-ok">${t("create_branch")}</button>
    </div>
  `;

  document.getElementById("new-branch-name").focus();
  document.getElementById("create-branch-cancel").onclick = close;

  document.getElementById("create-branch-ok").onclick = async () => {
    const name = document.getElementById("new-branch-name").value.trim();
    if (!name) return;
    const startPoint = document.getElementById("new-branch-start").value.trim() || undefined;
    close();
    if(epoch!==projectEpoch)return;
    try{await saveDirtyTabs()}catch(e){setStatus(e.message,'error');return}
    await changeCheckout(epoch,'branches',{name,start_point:startPoint});
  };

  // Allow Enter to submit
  document.getElementById("new-branch-name").onkeydown = (e) => {
    if (e.key === "Enter") document.getElementById("create-branch-ok").click();
  };
}

async function deleteBranch(name) {
  const epoch=projectEpoch;
  if (!await everConfirm(t("confirm_delete_branch").replace("{name}", name),(currentLang==='zh'?'删除分支':'Delete branch'),{danger:true})) return;
  if(epoch!==projectEpoch||team.room())return;
  try {
    const result = await api("DELETE", `/api/projects/${enc(S.projectName)}/git/branches/${enc(name)}`);
    if (result.success) {
      setStatus(`${t("branch_deleted")}: ${name}`, "success");
      // Refresh dropdown if open
      const dd = document.getElementById("git-branch-dropdown");
      if (dd.style.display !== "none") showBranchDropdown();
    } else {
      setStatus(result.message, "error");
    }
  } catch (e) {
    setStatus(e.message, "error");
  }
}

// ── Worktree management ──

let worktreeRequest=0;
async function refreshWorktrees() {
  const ticket=++worktreeRequest,epoch=projectEpoch;
  const list = document.getElementById("git-worktree-list");
  list.innerHTML = `<div style="padding:8px 12px;font-size:12px;color:var(--text-dim)">${t("loading")}</div>`;

  try {
    const worktrees = await api("GET", `/api/projects/${enc(S.projectName)}/git/worktrees`);
    if(ticket!==worktreeRequest||epoch!==projectEpoch)return;
    list.innerHTML = "";

    if (worktrees.length <= 1) {
      list.innerHTML = `<div class="git-worktree-empty">${t("no_worktrees")}</div>`;
      return;
    }

    for (const wt of worktrees) {
      const item = document.createElement("div");
      item.className = "git-worktree-item" + (wt.is_main ? " current" : "");

      const info = document.createElement("div");
      info.style.cssText = "flex:1;min-width:0";

      const topRow = document.createElement("div");
      topRow.style.cssText = "display:flex;align-items:center;gap:6px";

      const branchSpan = document.createElement("span");
      branchSpan.className = "git-worktree-branch";
      branchSpan.textContent = wt.branch;
      topRow.appendChild(branchSpan);

      const headSpan = document.createElement("span");
      headSpan.className = "git-worktree-head";
      headSpan.textContent = wt.head;
      topRow.appendChild(headSpan);

      if (wt.is_main) {
        const badge = document.createElement("span");
        badge.className = "git-worktree-main-badge";
        badge.textContent = t("worktree_main");
        topRow.appendChild(badge);
      }

      info.appendChild(topRow);

      const pathSpan = document.createElement("div");
      pathSpan.className = "git-worktree-path";
      pathSpan.textContent = wt.path;
      pathSpan.title = wt.path;
      info.appendChild(pathSpan);

      item.appendChild(info);

      item.onclick = () => {if(epoch===projectEpoch)switchWorktree(wt.path)};

      if (!wt.is_main) {
        const actions = document.createElement("div");
        actions.className = "git-worktree-actions";
        const removeBtn = document.createElement("button");
        removeBtn.textContent = "✕";
        removeBtn.title = t("remove_worktree");
        removeBtn.onclick = (e) => { e.stopPropagation(); removeWorktree(wt.path, wt.branch); };
        actions.appendChild(removeBtn);
        item.appendChild(actions);
      }

      list.appendChild(item);
    }
  } catch {
    if(ticket!==worktreeRequest||epoch!==projectEpoch)return;
    list.innerHTML = `<div class="git-worktree-empty">${t("no_worktrees")}</div>`;
  }
}

async function switchWorktree(path) {
  const epoch=projectEpoch;
  let discard=false;
  // Check for unsaved editor changes before switching
  if (S.modified && S.modified.size > 0) {
    const action = await new Promise((resolve) => {
      let settled = false;
      const finish = (value) => { if (settled) return; settled = true; resolve(value); close(); };
      const { dialog, close } = openDialog(() => finish("cancel"));

      const title = document.createElement("h3");
      title.textContent = t("unsaved_changes");
      dialog.appendChild(title);

      const btns = document.createElement("div");
      btns.className = "git-dialog-buttons";

      const cancelBtn = document.createElement("button");
      cancelBtn.className = "sm";
      cancelBtn.textContent = t("cancel");
      cancelBtn.onclick = close;

      const discardBtn = document.createElement("button");
      discardBtn.className = "sm";
      discardBtn.textContent = t("discard_and_continue");
      discardBtn.onclick = () => finish("discard");

      const saveBtn = document.createElement("button");
      saveBtn.className = "sm primary";
      saveBtn.textContent = t("save_and_continue");
      saveBtn.onclick = () => finish("save");

      btns.appendChild(cancelBtn);
      btns.appendChild(discardBtn);
      btns.appendChild(saveBtn);
      dialog.appendChild(btns);
    });
    if (action === "cancel") return;
    if(epoch!==projectEpoch)return;
    if(action==='save'){
      try{await saveDirtyTabs()}catch(e){setStatus(e.message,'error');return}
    }
    discard=action==='discard';
  }
  await changeCheckout(epoch,'worktrees/switch',{path},{discard});
}

async function addWorktreeDialog() {
  let branches;
  try {
    branches = await loadBranches();
  } catch {
    setStatus("Failed to load branches", "error");
    return;
  }
  const availableBranches = branches.local.filter(b => b !== branches.current);
  const { dialog, close } = openDialog();

  // Title
  const title = document.createElement("h3");
  title.textContent = t("add_worktree").replace(/^\+\s*/, "");
  dialog.appendChild(title);

  // Branch select
  const selectDiv = document.createElement("div");
  selectDiv.style.cssText = "margin-bottom:12px";
  const selectLabel = document.createElement("label");
  selectLabel.style.cssText = "font-size:12px;color:var(--text-dim);display:block;margin-bottom:4px";
  selectLabel.textContent = t("select_branch");
  selectDiv.appendChild(selectLabel);

  const select = document.createElement("select");
  select.id = "worktree-branch-select";
  select.style.cssText = "width:100%;padding:6px 8px;border:1px solid var(--border);border-radius:4px;background:var(--bg);color:var(--fg);font-size:13px;box-sizing:border-box";

  if (availableBranches.length === 0) {
    addOption(select, "", t("no_worktrees")).disabled = true;
  } else {
    for (const b of availableBranches) {
      addOption(select, b, b);
    }
  }
  selectDiv.appendChild(select);
  dialog.appendChild(selectDiv);

  // Buttons
  const btns = document.createElement("div");
  btns.className = "git-dialog-buttons";
  const cancelBtn = document.createElement("button");
  cancelBtn.className = "sm";
  cancelBtn.textContent = t("cancel");
  const okBtn = document.createElement("button");
  okBtn.className = "sm primary";
  okBtn.textContent = t("create_worktree");
  if (availableBranches.length === 0) okBtn.disabled = true;
  btns.appendChild(cancelBtn);
  btns.appendChild(okBtn);
  dialog.appendChild(btns);

  cancelBtn.onclick = close;
  okBtn.onclick = async () => {
    const branch = select.value;
    if (!branch) return;
    close();
    setStatus(t("loading"));
    try {
      const result = await api("POST", `/api/projects/${enc(S.projectName)}/git/worktrees`, { branch });
      if (result.success) {
        setStatus(`${t("worktree_created")}: ${branch}`, "success");
        await refreshWorktrees();
      } else {
        setStatus(result.message, "error");
      }
    } catch (e) {
      setStatus(e.message, "error");
    }
  };
}

async function removeWorktree(path, branchName) {
  const confirmed = await new Promise((resolve) => {
    let settled = false;
    const finish = (value) => { if (settled) return; settled = true; resolve(value); close(); };
    const { dialog, close } = openDialog(() => finish(false));

    const title = document.createElement("h3");
    title.textContent = t("confirm_remove_worktree").replace("{name}", branchName);
    dialog.appendChild(title);

    const btns = document.createElement("div");
    btns.className = "git-dialog-buttons";

    const cancelBtn = document.createElement("button");
    cancelBtn.className = "sm";
    cancelBtn.textContent = t("cancel");

    const okBtn = document.createElement("button");
    okBtn.className = "sm primary";
    okBtn.textContent = t("remove_worktree");

    btns.appendChild(cancelBtn);
    btns.appendChild(okBtn);
    dialog.appendChild(btns);

    cancelBtn.onclick = () => finish(false);
    okBtn.onclick = () => finish(true);
  });
  if (!confirmed) return;

  try {
    const result = await api("DELETE", `/api/projects/${enc(S.projectName)}/git/worktrees`, { path });
    if (result.success) {
      setStatus(`${t("worktree_removed")}: ${branchName}`, "success");
      await refreshWorktrees();
    } else {
      setStatus(result.message, "error");
    }
  } catch (e) {
    setStatus(e.message, "error");
  }
}

async function openAsWorktree(branch) {
  const epoch=projectEpoch;
  setStatus(t("loading"));
  try {
    const result = await api("POST", `/api/projects/${enc(S.projectName)}/git/worktrees`, { branch });
    if(epoch!==projectEpoch)return;
    if (result.success) {
      setStatus(`${t("worktree_created")}: ${branch}`, "success");
      await switchWorktree(result.path);
      switchGitSubTab("versions");
    } else {
      setStatus(result.message, "error");
    }
  } catch (e) {
    setStatus(e.message, "error");
  }
}

function switchGitSubTab(tabName) {
  document.querySelectorAll(".git-sub-tab").forEach(b => {
    const on = b.dataset.gitTab === tabName;
    b.classList.toggle("active", on);
    b.setAttribute("aria-selected", on ? "true" : "false");
  });
  document.getElementById("git-changes-panel").style.display = tabName === "changes" ? "" : "none";
  document.getElementById("git-history-panel").style.display = tabName === "history" ? "" : "none";
  document.getElementById("git-versions-panel").style.display = tabName === "versions" ? "" : "none";
  if (tabName === "history") refreshGitLog();
  if (tabName === "versions") refreshWorktrees();
}

async function refreshGitLog() {
  if (!S.projectName) return;
  const request=++gitLogRequest;
  const list = document.getElementById("git-log-list");
  list.innerHTML = "";
  try {
    const commits = await api("GET", `/api/projects/${enc(S.projectName)}/git/log`);
    if(request!==gitLogRequest)return;
    if (!commits.length) {
      list.innerHTML = `<div class="git-log-empty">${t("no_commits")}</div>`;
      return;
    }
    for (const c of commits) {
      const entry = document.createElement("div");
      entry.className = "git-log-entry";
      entry.innerHTML = `<div class="git-log-top"><span class="git-log-hash">${escapeHtml(c.hash)}</span><span class="git-log-date">${escapeHtml(new Date(c.date).toLocaleDateString())}</span></div>`
        + `<div class="git-log-msg">${escapeHtml(c.message)}</div>`
        + `<div class="git-log-author">${escapeHtml(c.author)}</div>`;
      entry.onclick = () => showCommitDiff(c.hash);
      list.appendChild(entry);
    }
  } catch (err) {
    if(request!==gitLogRequest)return;
    list.innerHTML = `<div class="git-log-empty">${escapeHtml(err.message)}</div>`;
  }
}

async function showCommitDiff(hash) {
  if (!S.projectName) return;
  const request=++diffRequest;
  S._diffFilePath=null;diffCommit=hash;
  document.querySelectorAll("#git-files .git-file.active").forEach(el=>el.classList.remove("active"));
  _openDiffPane();
  document.getElementById("diff-title").textContent = hash;
  const content = document.getElementById("diff-content");
  content.innerHTML = `<div class="diff-no-changes">${t("loading")}</div>`;
  try {
    const resp = await workspaceFetch(`/api/projects/${enc(S.projectName)}/git/diff?commit=${encodeURIComponent(hash)}`);
    if(!resp.ok)throw Error("HTTP "+resp.status);
    const text = await resp.text();
    if(request!==diffRequest)return;
    if (!text.trim()) {
      content.innerHTML = `<div class="diff-no-changes">${t("empty_commit")}</div>`;
      return;
    }
    _renderDiffText(text, content);
  } catch (err) {
    if(request!==diffRequest)return;
    content.innerHTML = `<div class="diff-no-changes">${escapeHtml(err.message)}</div>`;
  }
}

// ══════════════════════════════════════════
// New File / Folder (root level)
// ══════════════════════════════════════════
function showNewFileModal() {
  showNewFileInDirModal("");
}

function showNewFolderModal() {
  showNewFolderInDirModal("");
}

// ══════════════════════════════════════════
// Modal
// ══════════════════════════════════════════
function showModal(title, bodyHtml, buttons) {
  disposeFiles?.();disposeFiles=null;
  document.getElementById("modal-title").textContent = title;
  document.getElementById("modal-body").innerHTML = bodyHtml;
  const actions = document.getElementById("modal-actions");
  actions.innerHTML = "";
  for (const b of buttons) {
    const btn = document.createElement("button");
    btn.textContent = b.label;
    if (b.primary) btn.className = "primary";
    btn.onclick = b.action;
    actions.appendChild(btn);
  }
  const overlay = document.getElementById("modal-overlay");
  overlay.style.display = "flex";
  overlay.onclick = (e) => { if (e.target === overlay) closeModal(); };
}

function closeModal() { if(treeBusy)return;disposeFiles?.();disposeFiles=null;document.getElementById("modal-overlay").style.display = "none"; }

// ══════════════════════════════════════════
// Keyboard Shortcuts
// ══════════════════════════════════════════

const isMac = /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgentData?.platform || navigator.userAgent);
const MOD = isMac ? "⌘" : "Ctrl";

function showShortcutsPopup() {
  const groupOrder = ["shortcut_editing", "shortcut_compile", "shortcut_navigation", "shortcut_git", "shortcut_pdf", "shortcut_layout", "shortcut_general"];
  const groups = {};
  for (const g of groupOrder) groups[g] = [];

  for (const [id, b] of Object.entries(keybindings)) {
    if (b.key && b.group && groups[b.group]) {
      const overrides = (S._globalSettings && S._globalSettings.keybindings) || {};
      groups[b.group].push({ id, keys: keybindingLabel(id), desc: t(b.desc), customized: !!overrides[id] && Object.keys(overrides[id]).every(k=>overrides[id][k]===b[k]) });
    }
  }
  for(const [key,en,cn] of sourceKeys){
    const parts=key.split("+");
    if(parts.at(-1).length===1)parts[parts.length-1]=parts.at(-1).toUpperCase();
    groups.shortcut_editing.push({id:"_"+key,keys:MOD+"+"+parts.join("+"),desc:currentLang==="zh"?cn:en});
  }
  for(const [keys,en,cn] of [["Ctrl+Space","Autocomplete","自动补全"],["Tab","Indent","缩进"],["Shift+Tab","Unindent","取消缩进"]])
    groups.shortcut_editing.push({id:"_"+keys,keys,desc:currentLang==="zh"?cn:en});
  // Add non-rebindable entries
  groups.shortcut_pdf.push({id:"_zoom",keys:MOD+"+±",desc:currentLang==="zh"?"缩放 PDF":"Zoom PDF"});
  groups["shortcut_pdf"].unshift({ id: "_synctex", keys: MOD + "+Click", desc: t("sc_synctex") });
  groups["shortcut_general"].push({ id: "_escape", keys: "Esc", desc: t("sc_close") });

  const container = document.getElementById("shortcuts-content");
  container.innerHTML = groupOrder.map(g => {
    const items = groups[g];
    if (!items.length) return "";
    return `
    <div class="shortcut-group">
      <div class="shortcut-group-title">${t(g)}</div>
      ${items.map(s => `
        <div class="shortcut-row${s.id.startsWith("_") ? "" : " rebindable"}" data-action="${s.id}">
          <span class="shortcut-desc">${s.desc}</span>
          <span class="shortcut-keys">${s.keys.split("+").map(k => `<kbd>${k}</kbd>`).join('<span>+</span>')}</span>
          ${s.customized ? `<button class="reset-btn" title="${t("reset_keybinding")}">&times;</button>` : ""}
        </div>
      `).join("")}
    </div>
  `;
  }).join("");

  container.querySelectorAll(".shortcut-row.rebindable").forEach(row => {
    row.onclick = (e) => {
      if (e.target.closest(".reset-btn")) { resetKeybinding(row.dataset.action); return; }
      startRebind(row.dataset.action, row);
    };
  });

  document.getElementById("shortcuts-popup").classList.add("open");
}

let _activeRebindCleanup = null;

function startRebind(actionId, row) {
  if (_activeRebindCleanup) _activeRebindCleanup();
  const keysSpan = row.querySelector(".shortcut-keys");
  const orig = keysSpan.innerHTML;
  keysSpan.innerHTML = '<kbd class="recording">' + t("press_new_key") + '</kbd>';
  row.classList.add("recording");

  function cleanup() {
    row.classList.remove("recording");
    document.removeEventListener("keydown", handler, true);
    _activeRebindCleanup = null;
  }

  _activeRebindCleanup = () => { keysSpan.innerHTML = orig; cleanup(); };

  async function handler(e) {
    e.preventDefault();
    e.stopPropagation();
    if (e.key === "Escape") { _activeRebindCleanup(); return; }
    if (["Control", "Meta", "Shift", "Alt"].includes(e.key)) return;

    const newBinding = { key:e.key, mod:false, ctrl:false, shift:false, alt:false };
    if (e.metaKey && !e.ctrlKey) newBinding.mod = true;
    else if (e.ctrlKey && !e.metaKey) {
      const origBinding = DEFAULT_KEYBINDINGS[actionId];
      if (isMac || (origBinding && origBinding.ctrl)) newBinding.ctrl = true;
      else newBinding.mod = true;
    } else if (e.ctrlKey || e.metaKey) {
      newBinding.mod = true;
      if(isMac&&actionId.startsWith('layout_'))newBinding.ctrl=true;
    }
    if (e.shiftKey) newBinding.shift = true;
    if (e.altKey) newBinding.alt = true;

    if(newBinding.mod&&!newBinding.alt&&sourceKeys.some(([k])=>k===((e.shiftKey?"Shift+":"")+e.key.toLowerCase()))){
      _activeRebindCleanup();showToast(currentLang==="zh"?"此组合键已用于编辑器":"Reserved editor shortcut","warn");return;
    }
    // Conflict detection
    for (const [id, b] of Object.entries(keybindings)) {
      if (id === actionId) continue;
      const testEvt = { key: newBinding.key, ctrlKey: (!isMac&&!!newBinding.mod) || !!newBinding.ctrl, metaKey: isMac&&!!newBinding.mod, shiftKey: !!newBinding.shift, altKey: !!newBinding.alt };
      if (matchesKeybinding(testEvt, id)) {
        const conflictDesc = t(b.desc);
        document.removeEventListener("keydown", handler, true);
        if (!await everConfirm(currentLang==="zh"?`此快捷键已用于“${conflictDesc}”，是否覆盖？`:`This combo is already used by "${conflictDesc}". Override?`,(currentLang==='zh'?'覆盖':'Override'),{danger:true})) {
          _activeRebindCleanup();
          return;
        }
        break;
      }
    }

    const overrides = (S._globalSettings && S._globalSettings.keybindings) || {};
    overrides[actionId] = newBinding;
    api("PUT", "/api/settings", { keybindings: overrides }).catch(err => {
      console.warn("Failed to save keybinding:", err.message);
    });
    S._globalSettings = S._globalSettings || {};
    S._globalSettings.keybindings = overrides;
    loadKeybindings(overrides);
    cleanup();
    showShortcutsPopup();
  }
  document.addEventListener("keydown", handler, true);
}

function resetKeybinding(actionId) {
  const overrides = (S._globalSettings && S._globalSettings.keybindings) || {};
  delete overrides[actionId];
  api("PUT", "/api/settings", { keybindings: overrides }).catch(err => {
    console.warn("Failed to save keybinding:", err.message);
  });
  S._globalSettings = S._globalSettings || {};
  S._globalSettings.keybindings = overrides;
  loadKeybindings(overrides);
  showShortcutsPopup();
}

// ══════════════════════════════════════════
// Word Count
// ══════════════════════════════════════════
async function showWordCount() {
  if (!S.projectName) return;

  const container = document.getElementById("wordcount-content");
  container.innerHTML = `<div style="text-align:center;padding:16px;color:var(--text-dim)">${t("wc_loading")}</div>`;
  document.getElementById("wordcount-popup").classList.add("open");

  try {
    const stats = await api("GET", `/api/projects/${enc(S.projectName)}/wordcount`);
    const rows = [
      { label: t("wc_words_in_text"), value: stats.words_in_text },
      { label: t("wc_words_in_headers"), value: stats.words_in_headers },
      { label: t("wc_words_outside_text"), value: stats.words_outside_text },
      { label: t("wc_words_in_captions"), value: stats.words_in_captions },
      { label: t("wc_math_inline"), value: stats.math_inline },
      { label: t("wc_math_display"), value: stats.math_display },
    ];
    container.innerHTML = rows.map(r => `
      <div class="wordcount-row">
        <span class="wc-label">${r.label}</span>
        <span class="wc-value">${r.value.toLocaleString()}</span>
      </div>
    `).join("") + `
      <div class="wordcount-row wc-total">
        <span class="wc-label">${t("wc_total")}</span>
        <span class="wc-value">${stats.total.toLocaleString()}</span>
      </div>
    `;
  } catch (err) {
    container.innerHTML = `<div style="text-align:center;padding:16px;color:var(--red)">${t("wc_error")}: ${escapeHtml(err.message)}</div>`;
  }
}

// ══════════════════════════════════════════
// Deep links (#/<project>/<file>:<line>)
// ══════════════════════════════════════════

/**
 * Parse `#/<project>/<file>:<line>` into its parts. Returns null when the
 * hash is not a deep link.
 */
function parseDeepLink(hash) {
  if (!hash || !hash.startsWith("#/")) return null;
  const rest = hash.slice(2);
  const slash = rest.indexOf("/");
  if (slash <= 0) return null;
  let project;
  try {
    project = decodeURIComponent(rest.slice(0, slash));
  } catch {
    return null;
  }
  let filePart = rest.slice(slash + 1);
  let line = null;
  const lineMatch = filePart.match(/:(\d+)$/);
  if (lineMatch) {
    line = parseInt(lineMatch[1], 10);
    filePart = filePart.slice(0, lineMatch.index);
  }
  if (!project || !filePart) return null;
  let file;
  try {
    file = filePart.split("/").map(decodeURIComponent).join("/");
  } catch {
    return null;
  }
  if (!file) return null;
  return { project, file, line };
}

/** Replace the hash without adding a history entry or firing hashchange. */
function _setHash(hash) {
  const target = hash || (location.pathname + location.search);
  // `history` is the CodeMirror undo helper in this module; use the window
  // property explicitly.
  if (location.hash !== (hash || "")) {
    window.history.replaceState(null, "", target);
  }
}

function clearDeepLink() {
  _setHash("");
}

function writeDeepLink(filePath, line = 1) {
  if(location.hash==="#projects")return;
  if (!S.projectName || !filePath) return;
  if(accountRoot.workspace){
    // Keep the cursor in this history entry, never in the visible project URL.
    window.history.replaceState({source:{project:S.projectName,file:filePath,line}},'',dashboard.url(S.projectName));
    return;
  }
  const project = encodeURIComponent(S.projectName);
  const file = filePath.split("/").map(encodeURIComponent).join("/");
  _setHash(`#/${project}/${file}:${line}`);
}

let _deepLinkTimer = null;

function activeEditor() {
  const entry = S.activeTab ? S.editors.get(S.activeTab) : null;
  return entry ? entry.view : null;
}

function lineFromCursor(view) {
  return view.state.doc.lineAt(view.state.selection.main.head).number;
}

function lineFromViewport(view) {
  const block = view.lineBlockAtHeight(Math.max(0, view.scrollDOM.scrollTop + 4));
  return view.state.doc.lineAt(block.from).number;
}

/** Debounced hash refresh from the active editor's cursor or viewport top. */
function scheduleDeepLinkUpdate(useViewport = false, delay = 400) {
  clearTimeout(_deepLinkTimer);
  _deepLinkTimer = setTimeout(() => {
    const view = activeEditor();
    const listView = document.getElementById("project-list-view");
    if (!view || !S.currentFile || !S.projectName) return;
    if (listView && listView.style.display !== "none") return;
    writeDeepLink(S.currentFile, useViewport ? lineFromViewport(view) : lineFromCursor(view));
  }, delay);
}

/** Open a parsed deep link, falling back to the project list on failure. */
async function applyDeepLink(link, projectNames) {
  let names = projectNames;
  if (!names) {
    try {
      names = (await api("GET", "/api/projects")).map((p) => p.name);
    } catch {
      names = [];
    }
  }
  if (!names.includes(link.project)) {
    clearDeepLink();
    await showProjectList();
    const msg = t("deep_link_project_missing").replace("{name}", link.project);
    S._deepLinkNotice = msg;
    setStatus(msg, "warning");
    return false;
  }
  // The project list may be visible while S.projectName still holds the last
  // project (e.g. after a failed deep link); reopen so the editor shows.
  const listVisible =
    document.getElementById("project-list-view").style.display !== "none";
  if (S.projectName !== link.project || listVisible) await openProject(link.project);
  if (!(S.files || []).includes(link.file)) {
    clearDeepLink();
    await showProjectList();
    const msg = t("deep_link_file_missing").replace("{file}", link.file);
    S._deepLinkNotice = msg;
    setStatus(msg, "warning");
    return false;
  }
  await openFileAtLine(link.file, link.line || 1);
  return true;
}

async function handleHashChange() {
  if(accountRoot.workspace&&/^#share=[a-f0-9]{64}$/.test(location.hash)){location.reload();return}
  if(!S._ready)return;
  const link = parseDeepLink(location.hash);
  if(accountRoot.workspace && link){
    if((link.project===S.projectName || dashboard.projectById(link.project)===S.projectName)
       && S.files.includes(link.file)){
      const hash=location.hash;
      try {
        await openFileAtLine(link.file,Math.max(1,link.line||1));
        if(location.hash===hash && S.currentFile===link.file)writeDeepLink(link.file,link.line||1);
      } catch(err) {
        if(location.hash===hash)showToast(err.message,'error');
      }
    }else location.reload();
    return;
  }
  if(S.mode!=='multi')return;
  if (!link) return;
  await applyDeepLink(link);
}

async function copyDeepLink() {
  const view = activeEditor();
  const line=view?lineFromCursor(view):1;
  if (S.currentFile) writeDeepLink(S.currentFile,line);
  let url = location.href;
  if(accountRoot.workspace && S.currentFile){
    const file=S.currentFile.split('/').map(encodeURIComponent).join('/');
    url+='#/'+location.pathname.split('/').pop()+'/'+file+':'+line;
  }
  try {
    await navigator.clipboard.writeText(url);
    setStatus(t("link_copied"), "success");
    showToast(t("link_copied"), "success");
  } catch {
    setStatus(url, "warning");
  }
}

// ══════════════════════════════════════════
// Token authentication (401 on first /api/mode)
// ══════════════════════════════════════════
function showAuthPrompt() {
  if(document.documentElement.dataset.workspace){location.replace("/login");return;}
  const loading = document.getElementById("loading-overlay");
  if (loading) loading.classList.add("hidden");
  const prompt = document.getElementById("auth-prompt");
  if (!prompt) return;
  prompt.classList.add("open");
  const input = document.getElementById("auth-token");
  if (input) setTimeout(() => input.focus(), 0);
}

async function submitAuthToken(event) {
  event.preventDefault();
  const input = document.getElementById("auth-token");
  const errorEl = document.getElementById("auth-error");
  const submit = document.getElementById("auth-submit");
  if (!input || !input.value) return;
  const token = input.value;
  // Clear the field immediately; the secret lives only in this local.
  input.value = "";
  errorEl.hidden = true;
  submit.disabled = true;
  try {
    // The token goes straight to the server; it is never stored in JS state,
    // localStorage, or the URL.
    await api("POST", "/api/auth/session", { token });
    window.location.reload();
  } catch (err) {
    input.value = "";
    errorEl.textContent = err.status === 401 ? t("auth_invalid") : err.message;
    errorEl.hidden = false;
    input.focus();
  } finally {
    submit.disabled = false;
  }
}

/** Load /api/schema and mirror the auth state into the settings panel. */
async function loadApiInfo() {
  const stateEl = document.getElementById("api-auth-state");
  const logout = document.getElementById("btn-api-logout");
  try {
    const schema = await api("GET", "/api/schema");
    const required = !!accountRoot.workspace || !!schema.auth_required;
    if (stateEl) {
      stateEl.textContent = required ? t("auth_signed_in") : t("auth_none");
      stateEl.dataset.state = required ? "token" : "none";
    }
    if (logout) logout.hidden = !required;
  } catch (err) {
    if (stateEl) {
      stateEl.textContent = err.status === 401 ? t("auth_token_required") : err.message;
      stateEl.dataset.state = "error";
    }
    if (logout) logout.hidden = true;
  }
}

// ══════════════════════════════════════════
// Quick Open / command palette (Ctrl+P)
// ══════════════════════════════════════════
const QO = {
  matches: [],     // files: [{path, indices, score}] or actions: [{label, run, ...}]
  active: 0,       // active row index
  maxResults: 50,
  mode: "files",   // "files" or "actions"
  projects: [],    // cached project list for the switch-project actions
};

/**
 * Score a path against a query using subsequence fuzzy match.
 *
 * Returns null when the query is not a subsequence of the path; otherwise
 * an object {indices, score}. Higher scores rank earlier.
 */
function quickOpenScore(query, path) {
  if (!query) return { indices: [], score: 0 };
  const q = query.toLowerCase();
  const p = path.toLowerCase();
  const indices = [];
  let qi = 0;
  let score = 0;
  let lastMatchPos = -2;
  let consecutive = 0;
  const basenameStart = path.lastIndexOf("/") + 1;
  for (let i = 0; i < p.length && qi < q.length; i++) {
    if (p[i] === q[qi]) {
      indices.push(i);
      let bonus = 1;
      const prevCh = i > 0 ? p[i - 1] : "/";
      if (prevCh === "/") bonus += 25;
      else if (prevCh === "_" || prevCh === "-" || prevCh === "." || prevCh === " ") bonus += 10;
      if (i >= basenameStart) bonus += 6;
      if (lastMatchPos === i - 1) {
        consecutive++;
        bonus += 15 * consecutive;
      } else {
        consecutive = 0;
      }
      score += bonus;
      lastMatchPos = i;
      qi++;
    }
  }
  if (qi < q.length) return null;
  // Shorter paths win on ties
  score -= path.length * 0.1;
  return { indices, score };
}

function quickOpenFilter(query) {
  const files = S.files || [];
  const trimmed = query.trim();
  if (!trimmed) {
    // Empty query: tabs first (recent), then all files alphabetically
    const tabSet = new Set(S.tabs || []);
    const head = (S.tabs || []).slice();
    const tail = files.filter((f) => !tabSet.has(f)).sort();
    return [...head, ...tail].slice(0, QO.maxResults).map((path) => ({
      path,
      indices: [],
      score: 0,
    }));
  }
  const scored = [];
  for (const path of files) {
    const r = quickOpenScore(trimmed, path);
    if (r) scored.push({ path, indices: r.indices, score: r.score });
  }
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, QO.maxResults);
}

/** Build the command-palette action list for the current app state. */
function quickOpenActions() {
  const actions = [];
  if (S.mode === "multi") {
    for (const p of QO.projects) {
      actions.push({
        label: t("action_switch_project").replace("{name}", p.name),
        hint: t("projects"),
        run: () => openProject(p.name),
      });
    }
    actions.push({ label: t("action_home"), run: () => goHome() });
  }
  if (S.projectName) {
    actions.push({
      label: t("action_toggle_pdf"),
      run: () => {
        // On mobile the layout switcher is desktop-only; toggle the pane.
        if (MOBILE_QUERY.matches) {
          setMobilePane(S.mobilePane === "pdf" ? "editor" : "pdf");
        } else {
          setLayout(S.layoutMode === "pdf" ? "split" : "pdf");
        }
      },
    });
    actions.push({ label: t("action_toggle_log"), run: () => toggleLog() });
    actions.push({ label: t("action_compile"), run: () => compile() });
    actions.push({ label: t("action_toggle_sidebar"), run: () => toggleSidebar() });
    actions.push({ label: t("action_copy_link"), run: () => copyDeepLink() });
  }
  actions.push({
    label: t("action_settings"),
    run: () => document.getElementById("btn-settings").click(),
  });
  actions.push({
    label: t("action_api_docs"),
    run: () => window.open("/api/schema", "_blank", "noopener"),
  });
  return actions;
}

/** Fuzzy-filter the action list with the same scorer as files. */
function quickOpenFilterActions(query) {
  const actions = quickOpenActions();
  const q = query.trim();
  if (!q) return actions.map((a) => ({ ...a, indices: [], score: 0 }));
  const scored = [];
  for (const action of actions) {
    const r = quickOpenScore(q, action.label);
    if (r) scored.push({ ...action, indices: r.indices, score: r.score });
  }
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, QO.maxResults);
}

function _qoHighlight(text, indices, offset = 0) {
  if (!indices.length) return escapeHtml(text);
  const set = new Set(indices.map((i) => i - offset));
  let out = "";
  for (let i = 0; i < text.length; i++) {
    const ch = escapeHtml(text[i]);
    out += set.has(i) ? `<span class="qo-match">${ch}</span>` : ch;
  }
  return out;
}

/** Keep the combobox's aria-activedescendant in sync with the active row. */
function updateQuickOpenAria() {
  const input = document.getElementById("quick-open-input");
  const overlay = document.getElementById("quick-open-overlay");
  if (!input || !overlay) return;
  const open = overlay.classList.contains("open");
  input.setAttribute("aria-expanded", open ? "true" : "false");
  if (open && QO.matches.length) {
    input.setAttribute("aria-activedescendant", `qo-opt-${QO.active}`);
  } else {
    input.removeAttribute("aria-activedescendant");
  }
}

function renderQuickOpenResults() {
  const container = document.getElementById("quick-open-results");
  if (!QO.matches.length) {
    let msg;
    if (QO.mode === "actions") msg = t("quick_open_no_actions");
    else if (!S.projectName) msg = t("quick_open_no_project");
    else msg = t("quick_open_no_results");
    container.innerHTML = `<div class="qo-empty">${msg}</div>`;
    updateQuickOpenAria();
    return;
  }
  if (QO.active >= QO.matches.length) QO.active = QO.matches.length - 1;
  if (QO.active < 0) QO.active = 0;
  const html = QO.matches.map((m, idx) => {
    const cls = `qo-row${idx === QO.active ? " active" : ""}`;
    const selected = idx === QO.active ? "true" : "false";
    if (QO.mode === "actions") {
      return `<div class="${cls}" role="option" id="qo-opt-${idx}" aria-selected="${selected}" data-idx="${idx}">
        <span class="qo-name">${_qoHighlight(m.label, m.indices)}</span>
        ${m.hint ? `<span class="qo-hint">${escapeHtml(m.hint)}</span>` : ""}
      </div>`;
    }
    const slash = m.path.lastIndexOf("/");
    const name = slash >= 0 ? m.path.slice(slash + 1) : m.path;
    const dir = slash >= 0 ? m.path.slice(0, slash + 1) : "";
    const nameHtml = _qoHighlight(name, m.indices, slash + 1);
    const dirHtml = dir ? _qoHighlight(dir, m.indices, 0) : "";
    return `<div class="${cls}" role="option" id="qo-opt-${idx}" aria-selected="${selected}" data-idx="${idx}" data-path="${escapeHtml(m.path)}">
      <span class="qo-name">${nameHtml}</span>
      <span class="qo-dir">${dirHtml}</span>
    </div>`;
  }).join("");
  container.innerHTML = html;
  const activeEl = container.querySelector(".qo-row.active");
  if (activeEl) activeEl.scrollIntoView({ block: "nearest" });
  updateQuickOpenAria();
}

function quickOpenUpdate(value) {
  QO.mode = value.startsWith(">") ? "actions" : "files";
  const query = QO.mode === "actions" ? value.slice(1) : value;
  QO.matches = QO.mode === "actions"
    ? quickOpenFilterActions(query)
    : quickOpenFilter(query);
  QO.active = 0;
  const input = document.getElementById("quick-open-input");
  if (input) {
    input.placeholder = QO.mode === "actions"
      ? t("quick_open_actions_placeholder")
      : t("quick_open_placeholder");
  }
  renderQuickOpenResults();
}

function openQuickOpen(prefix = "") {
  const overlay = document.getElementById("quick-open-overlay");
  const input = document.getElementById("quick-open-input");
  if (!overlay || !input) return;
  // Show and focus synchronously: a fetch before this point would send the
  // first keystrokes into the editor.
  input.value = prefix;
  overlay.classList.add("open");
  quickOpenUpdate(prefix);
  input.focus();
  if (S.mode === "multi") {
    // Refresh the project list in the background; keep the typed query.
    api("GET", "/api/projects").then((projects) => {
      QO.projects = projects;
      if (overlay.classList.contains("open") && QO.mode === "actions") {
        quickOpenUpdate(input.value);
      }
    }).catch(() => { /* keep the cached list */ });
  }
}

function closeQuickOpen() {
  const overlay = document.getElementById("quick-open-overlay");
  if (!overlay || !overlay.classList.contains("open")) return;
  overlay.classList.remove("open");
  const input = document.getElementById("quick-open-input");
  input.blur();
  input.setAttribute("aria-expanded", "false");
  input.removeAttribute("aria-activedescendant");
}

function quickOpenPick(idx) {
  const match = QO.matches[idx];
  if (!match) return;
  const mode = QO.mode;
  closeQuickOpen();
  if (mode === "actions") {
    match.run();
    return;
  }
  openFile(match.path);
}

function setupQuickOpen() {
  const overlay = document.getElementById("quick-open-overlay");
  const input = document.getElementById("quick-open-input");
  const results = document.getElementById("quick-open-results");

  input.addEventListener("input", () => quickOpenUpdate(input.value));

  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      QO.active = Math.min(QO.active + 1, QO.matches.length - 1);
      renderQuickOpenResults();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      QO.active = Math.max(QO.active - 1, 0);
      renderQuickOpenResults();
    } else if (e.key === "Enter") {
      e.preventDefault();
      quickOpenPick(QO.active);
    } else if (e.key === "Escape") {
      e.preventDefault();
      closeQuickOpen();
    }
  });

  results.addEventListener("click", (e) => {
    const row = e.target.closest(".qo-row");
    if (!row) return;
    quickOpenPick(parseInt(row.dataset.idx, 10));
  });

  results.addEventListener("mousemove", (e) => {
    const row = e.target.closest(".qo-row");
    if (!row) return;
    const idx = parseInt(row.dataset.idx, 10);
    if (idx !== QO.active) {
      QO.active = idx;
      renderQuickOpenResults();
    }
  });

  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) closeQuickOpen();
  });
}


// ══════════════════════════════════════════
// Keybinding Registry
// ══════════════════════════════════════════

const DEFAULT_KEYBINDINGS = {
  save:           { key: "s", mod: true, desc: "sc_save", group: "shortcut_editing" },
  find:           { key: "f", mod: true, desc: "sc_find", group: "shortcut_editing", context: "editor" },
  replace:        { key: "h", mod: true, desc: "sc_replace", group: "shortcut_editing" },
  compile:        { key: "Enter", mod: true, desc: "sc_compile", group: "shortcut_compile" },
  toggle_log:     { key: "`", mod: true, desc: "sc_toggle_log", group: "shortcut_compile" },
  quick_open:     { key: "p", mod: true, desc: "sc_quick_open", group: "shortcut_navigation" },
  toggle_sidebar: { key: "b", shift:true, mod: true, desc: "sc_toggle_sidebar", group: "shortcut_navigation" },
  files_tab:      { key: "E", mod: true, shift: true, desc: "sc_files_tab", group: "shortcut_navigation" },
  git_tab:        { key: "G", mod: true, shift: true, desc: "sc_git_tab", group: "shortcut_navigation" },
  search_tab:     { key: "F", mod: true, shift: true, desc: "sc_search_tab", group: "shortcut_navigation" },
  outline_tab:    { key: "O", mod: true, shift: true, desc: "sc_outline_tab", group: "shortcut_navigation" },
  next_tab:       { key: "Tab", ctrl: true, desc: "sc_next_tab", group: "shortcut_navigation" },
  prev_tab:       { key: "Tab", ctrl: true, shift: true, desc: "sc_prev_tab", group: "shortcut_navigation" },
  close_tab:      { key: "w", mod: true, desc: "sc_close_tab", group: "shortcut_navigation" },
  commit:         { key: "C", mod: true, shift: true, alt: true, desc: "sc_commit", group: "shortcut_git" },
  push:           { key: "P", mod: true, shift: true, alt: true, desc: "sc_push", group: "shortcut_git" },
  forward_search: { key: "Enter", mod: true, shift: true, desc: "sc_forward_search", group: "shortcut_pdf" },
  pdf_search:     { key: "f", mod: true, desc: "sc_pdf_search", group: "shortcut_pdf", context: "pdf" },
  layout_split: {key:isMac?"ArrowDown":"",mod:true,ctrl:isMac,desc:"sc_layout_split",group:"shortcut_layout"},
  layout_editor: {key:isMac?"ArrowLeft":"",mod:true,ctrl:isMac,desc:"sc_layout_editor",group:"shortcut_layout"},
  layout_pdf: {key:isMac?"ArrowRight":"",mod:true,ctrl:isMac,desc:"sc_layout_pdf",group:"shortcut_layout"},
  layout_detach: {key:isMac?"ArrowUp":"",mod:true,ctrl:isMac,desc:"sc_layout_detach",group:"shortcut_layout"},
  layout_focus: {key:"m",mod:true,shift:true,desc:"sc_layout_focus",group:"shortcut_layout"},
  shortcuts:      { key: "F1", desc: "sc_shortcuts", group: "shortcut_general" },
};

let keybindings = {};

function loadKeybindings(overrides) {
  keybindings = {};
  for (const [id, def] of Object.entries(DEFAULT_KEYBINDINGS)) {
    const old=overrides[id];
    const collision=id==="toggle_sidebar"&&old?.mod&&!old.shift&&!old.alt&&["b","s"].includes(old.key?.toLowerCase());
    if (old && !collision) {
      const o = overrides[id];
      const pick = {};
      for (const k of ["key", "mod", "shift", "alt", "ctrl"]) {
        if (o[k] !== undefined) pick[k] = o[k];
      }
      keybindings[id] = { ...def, ...pick };
    } else {
      keybindings[id] = { ...def };
    }
  }
}

function keybindingLabel(id) {
  const b = keybindings[id] || DEFAULT_KEYBINDINGS[id];
  if (!b?.key) return "";
  if(id.startsWith('layout_')){
    const arrows={ArrowDown:'↓',ArrowUp:'↑',ArrowLeft:'←',ArrowRight:'→'};
    return [b.ctrl&&(!b.mod||isMac)&&(isMac?'⌃':'Ctrl'),b.mod&&MOD,b.shift&&(isMac?'⇧':'Shift'),b.alt&&(isMac?'⌥':'Alt'),arrows[b.key]||b.key.toUpperCase()].filter(Boolean).join('+');
  }
  const parts = [];
  if (b.mod) parts.push(MOD);
  if (b.ctrl && !b.mod) parts.push("Ctrl");
  if (b.shift) parts.push("Shift");
  if (b.alt) parts.push("Alt");
  parts.push(b.key===" "?"Space":b.key.length===1?b.key.toUpperCase():b.key);
  return parts.join("+");
}

function matchesKeybinding(e, id) {
  const b = keybindings[id];
  if (!b?.key) return false;
  if(id.startsWith('layout_') && (e.metaKey!==!!(isMac&&b.mod)||e.ctrlKey!==!!(b.ctrl||(!isMac&&b.mod))))return false;
  const mod = b.mod ? (isMac ? e.metaKey : e.ctrlKey) : (b.ctrl ? e.ctrlKey : false);
  if ((b.mod || b.ctrl) && !mod) return false;
  if (!(b.mod || b.ctrl) && (e.ctrlKey || e.metaKey)) return false;
  if (!!b.shift !== e.shiftKey) return false;
  if (!!b.alt !== e.altKey) return false;
  return e.key === b.key || e.key.toLowerCase() === b.key.toLowerCase();
}

// Handle the editor commands before CodeMirror's default multi-cursor,
// selection-history and insert-blank-line bindings consume the same chords.
function changeSelection(view, transform) {
  view.dispatch(view.state.changeByRange(range=>{
    const text=view.state.sliceDoc(range.from,range.to);
    const [insert,start,end]=transform(text);
    return {changes:{from:range.from,to:range.to,insert},
      range:EditorSelection.range(range.from+start,range.from+end)};
  }),{scrollIntoView:true,userEvent:"input"});
}
function formatSelection(view,cmd){
  const prefix='\\'+cmd+'{';
  const {state}=view,{from,to}=state.selection.main;
  if(state.selection.ranges.length===1&&from>=prefix.length&&state.sliceDoc(from-prefix.length,from)===prefix&&state.sliceDoc(to,to+1)==='}'){
    view.dispatch({changes:[{from:from-prefix.length,to:from},{from:to,to:to+1}],
      selection:{anchor:from-prefix.length,head:to-prefix.length},userEvent:'input'});
    return;
  }
  changeSelection(view,text=>{
    if(text.startsWith(prefix)&&text.endsWith('}')){
      const inner=text.slice(prefix.length,-1);
      return [inner,0,inner.length];
    }
    return [prefix+text+'}',prefix.length,prefix.length+text.length];
  });
}
function changeCase(view,upper){
  changeSelection(view,text=>{
    const result=upper?text.toUpperCase():text.toLowerCase();
    return [result,0,result.length];
  });
}
function toggleLatexComments(view){
  const {state}=view,lines=new Map();
  for(const {from,to} of state.selection.ranges){
    const last=state.doc.lineAt(to);
    const end=last.number-Number(to>from&&last.from===to);
    for(let i=state.doc.lineAt(from).number;i<=end;i++)lines.set(i,state.doc.line(i));
  }
  const selected=[...lines.values()];
  const uncomment=selected.every(l=>/^\s*%/.test(l.text));
  const changes=selected.map(l=>{
    const from=l.from+l.text.match(/^\s*/)[0].length;
    return uncomment?{from,to:from+(state.sliceDoc(from,from+2)==='% '?2:1)}:{from,insert:'% '};
  });
  view.dispatch({changes,userEvent:"input",scrollIntoView:true});
}
const sourceKeys=[
  ['z','Undo','撤销',undo],['y','Redo','重做',redo],
  ['Shift+z','Redo','重做',redo],['a','Select all','全选',selectAll],
  ['b','Bold','加粗',v=>formatSelection(v,'textbf')],
  ['i','Italic','斜体',v=>formatSelection(v,'textit')],
  ['/','Toggle comment','切换注释',toggleLatexComments],
  ['d','Delete line','删除当前行',deleteLine],
  ['Shift+l','Go to line','跳转到行',gotoLine],
  ['u','Uppercase','转为大写',v=>changeCase(v,true)],
  ['Shift+u','Lowercase','转为小写',v=>changeCase(v,false)],
  ['Home','Start of document','文件开头',cursorDocStart],
  ['End','End of document','文件末尾',cursorDocEnd]
];
// A collaborator may already have replaced the file at S.pdfUrl.
async function displayedPdfBlob(doc){
  return new Blob([await doc.getData()],{type:'application/pdf'});
}
async function openDisplayedPdf(doc){
  const tab=window.open('about:blank','_blank');
  if(!tab)return showToast(currentLang==='zh'?'请允许弹出窗口。':'Allow pop-ups to open the PDF.','warn');
  tab.opener=null;
  const epoch=projectEpoch;
  try{
    const blob=await displayedPdfBlob(doc);
    if(tab.closed)return;
    if(epoch!==projectEpoch){tab.close();return}
    const url=URL.createObjectURL(blob);
    setTimeout(()=>URL.revokeObjectURL(url),60000);
    tab.location.replace(url);
  }catch{
    if(!tab.closed)tab.close();
    if(epoch===projectEpoch)showToast(t('pdf_error'),'warn');
  }
}
function runLayout(mode){
  if(mode==='focus'){
    const focused=document.body.classList.toggle('focus-mode');
    localStorage.setItem('desk-focus',focused?'1':'0');
    S.editorView?.requestMeasure();
  }else if(mode==='detach'){
    if(S.pdfDoc&&S.pdfPreview==='pdf')openDisplayedPdf(S.pdfDoc);
    else showToast(t('no_pdf'),'warn');
  }else setLayout(mode);
}
function onEditorKey(e){
  if(document.getElementById("projects-home").open)return;
  if(e.isComposing||e.defaultPrevented||_activeRebindCleanup||e.target.closest('.version-window')||
    document.querySelector('.settings-popup.open,#shortcuts-popup.open,#wordcount-popup.open,#modal-overlay[style*="display: flex"]'))return;
  const v=S.editorView,inside=v?.contentDOM.contains(e.target);
  const mod=isMac?e.metaKey:e.ctrlKey;
  const take=()=>{e.preventDefault();e.stopPropagation()};
  if(document.body.classList.contains('desk') && S.projectName && !document.querySelector('dialog[open]') &&
      (inside||!e.target.closest('input,textarea,select,[contenteditable=true]'))){
    if(inside&&keyModeName&&keyModeName!=='none')return;
    if(inside&&e.key===' '&&!e.repeat&&!e.altKey&&!e.shiftKey&&!e.ctrlKey&&!e.metaKey&&accountRoot.workspace&&prefEnabled('ai-space')&&v.state.selection.main.empty&&!v.state.doc.lineAt(v.state.selection.main.head).text){
      take();document.querySelector('.rail-assistant')?.click();return;
    }
    for(const mode of ['split','editor','pdf','detach','focus']){
      if(matchesKeybinding(e,'layout_'+mode)){
        take();
        if(!e.repeat){
          document.querySelector('#toolbar-project .box[aria-expanded=true]')?.click();
          runLayout(mode);
        }
        return;
      }
    }
  }
  if(inside&&e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.shiftKey&&e.code==='Space'){
    take();startCompletion(v);return;
  }
  if(e.altKey&&!matchesKeybinding(e,'save')&&!matchesKeybinding(e,'compile')&&!matchesKeybinding(e,'find'))return;
  if(inside&&e.key==='Tab'&&!e.ctrlKey&&!e.metaKey&&!v.state.selection.main.empty){
    take();(e.shiftKey?indentLess:indentMore)(v);return;
  }
  if(e.target.closest('#pdf-pane')&&!e.target.closest('input,select,textarea')){
    const pdf=document.getElementById('pdf-container');
    if(mod&&['0','9'].includes(e.key)&&document.body.classList.contains('desk')){
      take();document.getElementById(e.key==='0'?'btn-pdf-zoom-fit':'fit-pdf-height').click();return;
    }
    if(mod&&['+','=','-'].includes(e.key)){
      take();document.getElementById(e.key==='-'?'btn-pdf-zoom-out':'btn-pdf-zoom-in').click();return;
    }
    if(!mod&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey){
      const step=pdf.querySelector('canvas')?.clientHeight+14||pdf.clientHeight;
      const offset={ArrowUp:-step,PageUp:-step,ArrowDown:step,PageDown:step,Home:-pdf.scrollHeight,End:pdf.scrollHeight}[e.key];
      if(typeof offset==='number'){take();pdf.scrollTop+=offset;return}
    }
  }
  if(e.ctrlKey&&e.metaKey)return;
  if(e.target.closest('input,textarea,select,[contenteditable=true]')&&!inside)return;
  if(matchesKeybinding(e,'save')||matchesKeybinding(e,'compile')){
    take();
    if(!S.projectName||e.repeat)return;
    if(S.compiling){S.manualBuild=true;return}
    compile();return;
  }
  if(!inside)return;
  if(matchesKeybinding(e,'find')){take();openSearchPanel(v);return}
  if(!mod)return;
  const key=(e.shiftKey?'Shift+':'')+(e.key.length===1?e.key.toLowerCase():e.key);
  const binding=sourceKeys.find(([k])=>k===key);
  if(binding){take();binding[3](v)}
}

function setupKeybindings() {
  const settings = S._globalSettings || {};
  loadKeybindings(settings.keybindings || {});

  const viewer=document.getElementById('pdf-container');
  viewer.tabIndex=0;
  viewer.addEventListener('pointerdown',e=>{
    if(!e.target.closest('input,button,a')&&document.activeElement!==viewer)viewer.focus({preventScroll:true});
  });
  document.addEventListener("keydown",onEditorKey,true);
  document.addEventListener("keydown", (e) => {
    if(e.defaultPrevented||e.isComposing)return;
    if(e.key!=="Escape"&&e.target.closest("input,textarea,select"))return;
    if (matchesKeybinding(e, "forward_search")) { e.preventDefault(); syncTexForwardSearch(); return; }
    if (matchesKeybinding(e, "files_tab")) { e.preventDefault(); switchSidebarTab("files"); return; }
    if (matchesKeybinding(e, "git_tab")) { e.preventDefault(); switchSidebarTab("git"); return; }
    if (matchesKeybinding(e, "search_tab")) { e.preventDefault(); switchSidebarTab("search"); return; }
    if (matchesKeybinding(e, "outline_tab")) { e.preventDefault(); switchSidebarTab("outline"); return; }
    if (matchesKeybinding(e, "commit")) { e.preventDefault(); doCommit(); return; }
    if (matchesKeybinding(e, "push")) { e.preventDefault(); doPush(); return; }
    if (matchesKeybinding(e, "shortcuts")) { e.preventDefault(); showShortcutsPopup(); return; }
    if (matchesKeybinding(e, "toggle_log")) { e.preventDefault(); toggleLog(); return; }
    if (matchesKeybinding(e, "toggle_sidebar")) { e.preventDefault(); toggleSidebar(); return; }
    if (matchesKeybinding(e, "replace")) {
      e.preventDefault();
      if (S.editorView) openSearchPanel(S.editorView);
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "p") {
      e.preventDefault();
      openQuickOpen(">");
      return;
    }
    if (matchesKeybinding(e, "quick_open")) { e.preventDefault(); openQuickOpen(); return; }
    if (matchesKeybinding(e, "close_tab")) {
      if (S.activeTab) { e.preventDefault(); closeTab(S.activeTab); }
      return;
    }
    const isPrev = matchesKeybinding(e, "prev_tab");
    if (isPrev || matchesKeybinding(e, "next_tab")) {
      e.preventDefault();
      cycleTabs(isPrev ? -1 : 1);
      return;
    }
    if (matchesKeybinding(e, "pdf_search")) {
      const pdfPane = document.getElementById("pdf-pane");
      const editorPane = document.getElementById("editor-pane");
      const inPdfPane = pdfPane && pdfPane.contains(document.activeElement);
      const pdfOnly = editorPane && editorPane.classList.contains("hidden");
      if (inPdfPane || pdfOnly) {
        e.preventDefault();
        e.stopPropagation();
        openPdfSearch();
        return;
      }
    }
    if (e.key === "Escape") { closePdfSearch(); closeModal(); closeContextMenu(); closeQuickOpen(); document.getElementById("settings-popup").classList.remove("open"); document.getElementById("shortcuts-popup").classList.remove("open"); document.getElementById("wordcount-popup").classList.remove("open"); if (document.getElementById("diff-pane").classList.contains("open")) closeDiffPane(); }
  });
}

// ══════════════════════════════════════════
// Wire up buttons
// ══════════════════════════════════════════
async function goHome() {
  if(treeBusy)return;
  if (S.mode === "single") return dashboard.home();
  if (S.mode !== "multi") return;
  const request=++navigationRequest;
  try { await saveDirtyTabs(); }
  catch(err){showToast(err.message,"error");return}
  if(treeBusy||request!==navigationRequest)return;
  leaveProject();
  fileNavigation++;
  pendingReads.clear();
  closeAllTabs();
  S.projectName = null;
  document.getElementById("project-name").textContent = "—";
  showProjectList();
}

/** The mobile back button only makes sense in multi-project mode. */
function syncHomeButton() {
  const btn = document.getElementById("btn-home-mobile");
  if (btn) btn.hidden = S.mode !== "multi";
}

// Mobile back affordance: the wordmark is hidden at <=900px, so phones need
// an explicit way back to the project list. Same handler as the wordmark.
document.getElementById("btn-home-mobile").onclick = goHome;
document.getElementById("btn-home").onclick = goHome;
document.getElementById("btn-compile").onclick = compile;
modeSelect().onchange = () => {
  localStorage.setItem("tinyleaf-paper-mode", modeSelect().value);
  compile();
};
document.getElementById("engine-select").addEventListener("change", updateMode);
document.getElementById("docker-toggle").addEventListener("change", () => queueMicrotask(updateMode));
document.getElementById("btn-clean").onclick = doClean;
document.getElementById("btn-export-zip").onclick = async () => {
  const project=S.projectName,epoch=projectEpoch;
  if(!project)return;
  const valid=()=>epoch===projectEpoch&&project===S.projectName;
  try{
    await saveDirtyTabs();
    if(valid())await dashboard.downloadSource(project,valid);
  }catch(err){if(valid())showToast(err.message,'error')}
};
async function saveAllChanges(){
  try{
    await saveDirtyTabs();
    if(S.autoCompile)scheduleBuild();
  }catch(err){showToast(err.message,'error')}
}
document.getElementById("btn-save").onclick = saveAllChanges;
// Serialize writes to the project config. Only the latest choice may roll back
// its control, and only to a value that actually made it to the server.
function savePreference(key,value,previous,restore){
  const project=S.projectName,epoch=projectEpoch;
  if(!project||team.room()?.access==='view'||treeBusy){restore(previous);return}
  const state=configPending.get(key)||{saved:previous,sequence:0};
  configPending.set(key,state);
  const ticket=++state.sequence;
  const path='/api/projects/'+enc(project)+'/config';
  configQueue=configQueue.then(async()=>{
    try{
      const receipt=await api('PUT',path,{[key]:value},AbortSignal.timeout(15000));
      if(receipt?.[key]!==value)throw Error(currentLang==='zh'?'未收到设置保存回执':'Missing settings receipt');
      state.saved=value;
    }catch(e){
      // A dropped acknowledgement may hide a successful write. Resolve it
      // before the next queued choice establishes its rollback value.
      if(epoch===projectEpoch&&(!e.status||e.status>=500)){
        try{
          const response=await workspaceFetch(path,{cache:'no-store',signal:AbortSignal.timeout(5000)});
          if(response.ok&&(await response.json())?.[key]===value){
            state.saved=value;
            return;
          }
        }catch{/* Fall back to the last confirmed value. */}
      }
      if(epoch!==projectEpoch||ticket!==state.sequence)return;
      restore(state.saved);
      showToast((currentLang==='zh'?'设置保存失败：':'Could not save setting: ')+e.message,'error');
    }finally{
      if(epoch===projectEpoch&&ticket===state.sequence)configPending.delete(key);
    }
  });
  return configQueue;
}
document.getElementById("main-file-select").onchange = (e) => {
  const previous=S.mainFile;
  S.mainFile=e.target.value;
  updateMode();
  savePreference('main_file',S.mainFile,previous,value=>{
    S.mainFile=value;
    _populateMainFileSelect();
    document.dispatchEvent(new Event('compiler-preferences'));
  });
};
document.getElementById("auto-compile-toggle").onchange = (e) => {
  const previous=S.autoCompile;
  S.autoCompile=e.target.checked;
  savePreference('auto_compile',S.autoCompile,previous,value=>{
    S.autoCompile=e.target.checked=value;
    document.dispatchEvent(new Event('compiler-preferences'));
  });
};
document.getElementById("btn-git-commit-selected").onclick = doCommit;
document.getElementById("btn-git-push").onclick = doPush;
const ignoreArtifactsBtn = document.getElementById("btn-git-ignore-artifacts");
if (ignoreArtifactsBtn) ignoreArtifactsBtn.onclick = ignoreArtifacts;
const selectSourcesBtn = document.getElementById("btn-git-select-sources");
if (selectSourcesBtn) selectSourcesBtn.onclick = selectGitSourcesOnly;
const artifactToggleBtn = document.getElementById("btn-artifact-toggle");
if (artifactToggleBtn) artifactToggleBtn.onclick = toggleArtifacts;
document.getElementById("btn-git-refresh").onclick = refreshGit;
document.getElementById("git-branch-btn").onclick = toggleBranchDropdown;
document.getElementById("btn-git-create-branch").onclick = createBranchDialog;
document.getElementById("btn-git-add-worktree").onclick = addWorktreeDialog;
document.querySelectorAll(".git-sub-tab").forEach(b => b.onclick = () => switchGitSubTab(b.dataset.gitTab));
document.getElementById("btn-diff-close").onclick = closeDiffPane;
document.getElementById("btn-diff-refresh").onclick = () => {
  if(diffCommit)return showCommitDiff(diffCommit);
  if (S._diffFilePath) {
    const active = document.querySelector("#git-files .git-file.active");
    showGitDiff(S._diffFilePath, active);
  }
};
document.getElementById("tab-files").onclick = () => switchSidebarTab("files");
document.getElementById("tab-git").onclick = () => switchSidebarTab("git");
document.getElementById("tab-search").onclick = () => switchSidebarTab("search");
document.getElementById("tab-outline").onclick = () => switchSidebarTab("outline");

const searchBox=document.getElementById('project-search-input');
// Returning to the field cancels a delayed jump even before the next
// input event. Keep the existing hits available until the query changes.
searchBox.addEventListener('pointerdown',cancelSearchJump);
searchBox.addEventListener('focus',cancelSearchJump);
searchBox.addEventListener('input',cancelProjectSearch);
document.getElementById('search-submit').onclick=()=>projectSearch(searchBox.value);
searchBox.addEventListener('keydown',e=>{
  if(e.isComposing)return;
  if(e.key==='Enter'){e.preventDefault();projectSearch(searchBox.value)}
  if(e.key==='Escape'){searchBox.value='';cancelProjectSearch()}
});
for(const option of document.querySelectorAll('#search-options button')){
  option.onclick=()=>{
    option.setAttribute('aria-pressed',String(option.getAttribute('aria-pressed')!=='true'));
    if(searchBox.value)projectSearch(searchBox.value);
  };
}
document.getElementById("search-results").addEventListener("click", (e) => {
  const header = e.target.closest(".search-file-header[data-toggle]");
  if (header) { const body = header.nextElementSibling; body.style.display = body.style.display === "none" ? "" : "none"; return; }
  const match = e.target.closest(".search-match[data-file]");
  if(match){
    const mark=e.target.closest('mark')||match.querySelector('mark');
    cancelSearchJump();
    const jump=searchJump=new AbortController();
    const hit=mark&&{column:Number(mark.dataset.column),text:clippedHits.get(mark)??mark.textContent};
    openFileAtLine(match.dataset.file,Number(match.dataset.line),undefined,hit,jump.signal)
      .catch(err=>{if(!jump.signal.aborted&&match.isConnected)showToast(err.message,'error')})
      .finally(()=>{if(searchJump===jump)searchJump=null});
  }
});
document.getElementById("btn-log-toggle").onclick = toggleLog;
document.getElementById("btn-log-copy").addEventListener("click", (e) => { e.stopPropagation(); copyLog(); });
document.getElementById("btn-new-file").onclick = showNewFileModal;
document.getElementById("btn-new-folder").onclick = showNewFolderModal;
document.getElementById("btn-search-file").onclick = toggleFileSearch;
document.getElementById("btn-upload-file").onclick = () => triggerUpload("");
document.getElementById("btn-locate-file").onclick = locateInTree;
document.getElementById("btn-close-file").onclick = closeFile;
document.getElementById("btn-collapse-all").onclick = () => {
  expandedDirs.clear();
  saveExpandedDirs();
  renderFileTree();
};
document.getElementById("log-header").onclick = toggleLog;
// Layout switcher
document.querySelectorAll(".layout-btn").forEach(btn => {
  btn.addEventListener("click", () => setLayout(btn.dataset.layout));
});
document.getElementById("btn-sidebar-toggle").addEventListener("click", toggleSidebar);
document.getElementById("btn-sidebar-status-toggle").addEventListener("click", toggleSidebar);
document.getElementById("btn-pdf-refresh").onclick = async () => {
  if (S.projectName) {
    const base = S.mainFile.replace(/\.tex$/i, ".pdf");
    loadPDF(S.pdfUrl || `/api/projects/${enc(S.projectName)}/output/${enc(base)}`, {preserveZoom:true});
  }
};
document.getElementById("btn-pdf-zoom-in").onclick = () => { S.pdfZoom = Math.min(S.pdfZoom + 0.25, 4); updateZoomLabel(); renderPDF(); };
document.getElementById("btn-pdf-zoom-out").onclick = () => { S.pdfZoom = Math.max(S.pdfZoom - 0.25, 0.25); updateZoomLabel(); renderPDF(); };
document.getElementById("btn-pdf-zoom-fit").onclick = () => { S.pdfZoom = 1.0; updateZoomLabel(); renderPDF(); };
document.getElementById("btn-pdf-zoom-comfort").onclick = () => {
  const container = document.getElementById("pdf-container");
  if (!container || !S.pdfDoc) return;
  const containerWidth = container.clientWidth - 40;
  const comfortWidth = Math.min(containerWidth, 800);
  S.pdfZoom = comfortWidth / containerWidth;
  updateZoomLabel();
  renderPDF();
};
document.getElementById("btn-pdf-hd").onclick = () => {
  S.pdfRenderHD = !S.pdfRenderHD;
  document.getElementById("btn-pdf-hd").classList.toggle("active", S.pdfRenderHD);
  localStorage.setItem("tinyleaf-pdf-hd", S.pdfRenderHD ? "1" : "0");
  renderPDF();
};
// Init HD button state
S.pdfRenderHD = localStorage.getItem("tinyleaf-pdf-hd") !== "0";
document.getElementById("btn-pdf-hd").classList.toggle("active", S.pdfRenderHD);

// ── PDF page navigation ──
{
  const input = document.getElementById("pdf-page-input");
  setupPdfPageObserver();
  document.getElementById("btn-pdf-prev").onclick = () => jumpToPdfPage(input.valueAsNumber - 1);
  document.getElementById("btn-pdf-next").onclick = () => jumpToPdfPage(input.valueAsNumber + 1);
  input.addEventListener("click", () => input.select());
  input.addEventListener("input", () => { pdfPageEditing = true; });
  input.addEventListener("keydown", e => {
    if (e.key !== "Enter" && e.key !== "Escape") return;
    e.preventDefault();
    pdfPageEditing = e.key === "Enter";
    input.blur();
  });
  input.addEventListener("blur", () => {
    const commit = pdfPageEditing;
    pdfPageEditing = false;
    if (commit) jumpToPdfPage(input.valueAsNumber);
    setupPdfPageObserver();
  });
}

// ── PDF search bar ──
document.getElementById("btn-pdf-search").onclick = openPdfSearch;
document.getElementById("btn-pdf-search-close").onclick = closePdfSearch;
document.getElementById("btn-pdf-search-prev").onclick = pdfSearchPrev;
document.getElementById("btn-pdf-search-next").onclick = pdfSearchNext;
document.getElementById("pdf-search-input").addEventListener("input", () => {
  clearTimeout(pdfSearchTimer);
  pdfSearchTimer = setTimeout(() => executePdfSearch(), 200);
});
document.getElementById("pdf-search-input").addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    if (e.shiftKey) pdfSearchPrev();
    else pdfSearchNext();
  }
  if (e.key === "Escape") {
    e.preventDefault();
    closePdfSearch();
  }
});

// ── SyncTeX: Ctrl/Cmd cursor hint + status bar ──
{
  const pdfEl = document.getElementById("pdf-container");
  const statusLeft = document.getElementById("status-left");
  let savedStatus = "";
  let ctrlHeld = false;
  let hoveringPdf = false;

  function updateSynctexHint() {
    if (ctrlHeld && hoveringPdf) {
      pdfEl?.classList.add("synctex-ready");
      savedStatus = statusLeft.textContent;
      statusLeft.textContent = t("sc_synctex");
    } else {
      pdfEl?.classList.remove("synctex-ready");
      if (statusLeft.textContent === t("sc_synctex")) statusLeft.textContent = savedStatus;
    }
  }

  document.addEventListener("keydown", (e) => {
    if (e.key === "Control" || e.key === "Meta") { ctrlHeld = true; updateSynctexHint(); }
  });
  document.addEventListener("keyup", (e) => {
    if (e.key === "Control" || e.key === "Meta") { ctrlHeld = false; updateSynctexHint(); }
  });
  pdfEl?.addEventListener("mouseenter", () => { hoveringPdf = true; updateSynctexHint(); });
  pdfEl?.addEventListener("mouseleave", () => { hoveringPdf = false; updateSynctexHint(); });
  window.addEventListener("blur", () => { ctrlHeld = false; hoveringPdf = false; updateSynctexHint(); });
}

// ── Auto-refresh on window focus ──
window.addEventListener("focus", () => {
  if (S.projectName) {
    refreshFiles();
    refreshGit();
  }
});

// ── Panel resize & collapse ──
(function initPanels() {
  const sidebar = document.getElementById("sidebar");
  const pdfPane = document.getElementById("pdf-pane");
  const resizeSidebar = document.getElementById("resize-sidebar");
  const resizePdf = document.getElementById("resize-pdf");

  // Restore saved widths
  const savedSidebarW = localStorage.getItem("tinyleaf-sidebar-width");
  if (savedSidebarW) sidebar.style.width = savedSidebarW + "px";

  const savedPdfW = localStorage.getItem("tinyleaf-pdf-width");
  if (savedPdfW) pdfPane.style.flex = "0 1 " + savedPdfW + "px";

  // Restore layout preset first, then honor individual sidebar toggle
  const savedLayout = localStorage.getItem("tinyleaf-layout") || "split";
  setLayout(savedLayout);
  if (savedLayout !== "pdf" && localStorage.getItem("tinyleaf-sidebar-collapsed") === "1") {
    sidebar.classList.add("collapsed");
    document.getElementById("editor-view").classList.add("sidebar-collapsed");
  }

  paneDivider(resizeSidebar,sidebar,width=>{
    sidebar.querySelector('.ai-wide [aria-pressed=true]')?.click();
    sidebar.style.width=width+'px';
    localStorage.setItem('tinyleaf-sidebar-width',width);
  },closed=>{
    document.getElementById('editor-view').classList.toggle('sidebar-collapsed',closed);
    localStorage.setItem('tinyleaf-sidebar-collapsed',closed?'1':'0');
  });
  paneDivider(resizePdf,pdfPane,width=>{
    pdfPane.style.flex='0 1 '+width+'px';
    localStorage.setItem('tinyleaf-pdf-width',width);
  },closed=>{
    if(!closed&&S.pdfDoc)requestAnimationFrame(()=>renderPDF());
  });
})();

// Deep links, token prompt, and the API panel are wired before init() so the
// 401 path still has working controls.
const copyLinkBtn = document.getElementById("btn-copy-link");
if (copyLinkBtn) copyLinkBtn.onclick = copyDeepLink;
const authForm = document.getElementById("auth-form");
if (authForm) authForm.addEventListener("submit", submitAuthToken);
const logoutBtn = document.getElementById("btn-api-logout");
if (logoutBtn) {
  logoutBtn.onclick = async () => {
    try { await flushPreferences(); await api("POST", "/api/auth/logout"); } catch(e) { showToast(e.message,'error');return }
    if(document.documentElement.dataset.workspace)location.assign('/login');
    else window.location.reload();
  };
}
window.addEventListener("hashchange", handleHashChange);

// Single-project desktop layout. Restore native controls for mobile.
const deskUI = {
  nodes: [], moves: [], texts: [], titles: [],
  paths: {
    upload:'M12 16V3m-5 5 5-5 5 5M4 16v4h16v-4',
    settings:'M3 6h5m4 0h9M3 12h11m4 0h3M3 18h5m4 0h9M8 4h4v4H8zM14 10h4v4h-4zM8 16h4v4H8z',
    bot:'M9 5a3 3 0 0 1 6 0h4a2 2 0 0 1 2 2v3a3 3 0 0 1 0 6v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-5a3 3 0 0 1 0-6V7a2 2 0 0 1 2-2z M6 8v12h12V8z M7 12a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0 M14 12a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0 M8 16h8v2H8z',
    typeSize:'M2 9h8a1.5 1.5 0 0 1 0 3H7.5v7.5a1.5 1.5 0 0 1-3 0V12H2a1.5 1.5 0 0 1 0-3z M10 3h12a1.5 1.5 0 0 1 0 3h-4.5v13.5a1.5 1.5 0 0 1-3 0V6H10a1.5 1.5 0 0 1 0-3z',
    formula:'M4 2h16q2 0 2 2v16q0 2-2 2H4q-2 0-2-2V4q0-2 2-2z M7 5v2H5v1.5h2v2h1.5v-2h2V7h-2V5z M5 15h5.5v1.6H5z M13.6 6.2l1.2-1.1 1.7 1.7 1.7-1.7 1.1 1.1-1.7 1.7 1.7 1.7-1.1 1.1L16.5 9l-1.7 1.7-1.2-1.1 1.8-1.7z M14 14h5v1.5h-5zm0 3h5v1.5h-5z',
    tagRef:'M3 2h8q1 0 2 1l9 9q1 1 0 2l-8 8q-1 1-2 0l-10-10q-1-1-1-2V4q0-2 2-2z M4.5 6.5a1.6 1.6 0 1 0 3.2 0 1.6 1.6 0 1 0-3.2 0',
    addNote:'M3 1h18q2 0 2 2v13q0 2-2 2H7l-4 4q-2 2-2-1V3q0-2 2-2z M11 6v3H8a1 1 0 0 0 0 2h3v3a1 1 0 0 0 2 0v-3h3a1 1 0 0 0 0-2h-3V6a1 1 0 0 0-2 0z',
    citeBook:'M4 3 15 1q2 0 2 2v14q0 2-2 2L5 21h13q1 0 1-1V5a1 1 0 0 1 2 0v16q0 2-2 2H5q-2 0-2-2V5q0-1.5 1-2z M6 6v12l2-.4v-12z',
    insertLink:'M8 15H6a5 5 0 1 1 0-10h11a5 5 0 0 1 5 5M8 10h8m2 3v7m-3.5-3.5h7',
    insertImage:'M4 3h9a6 6 0 0 0 8 8v10q0 1-1 1H4q-2 0-2-2V5q0-2 2-2z M5 18l4-5 3 3 3-4 4 6z M18 3v2h-2a1 1 0 0 0 0 2h2v2a1 1 0 0 0 2 0V7h2a1 1 0 0 0 0-2h-2V3a1 1 0 0 0-2 0z',
    insertTable:'M4 2h16q2 0 2 2v3H2V4q0-2 2-2z M2 9h5v13H4q-2 0-2-2z M9 9h6v13H9z M17 9h5v11q0 2-2 2h-3z',
    pencil:'M4 16 17 3l4 4L8 20l-5 1zM14 6l4 4',
    link:'M9 15l6-6M10 7l2-2a5 5 0 1 1 7 7l-2 2M14 17l-2 2a5 5 0 1 1-7-7l2-2',
    share:'M8 12a4 4 0 1 0 0-8 4 4 0 1 0 0 8M1 20v-2c0-6 14-6 14 0v2z M18 7h2v2h2v2h-2v2h-2v-2h-2V9h2z',
    doc:'M5 3h10l4 4v14H5zM14 3v6h5M9 12h6M9 16h6',
    close:'M6 6l12 12M18 6 6 18',
    box:'M3 3h18v18H3zM10 3v18m0-11h11',
    separate:'M13 4H4v16h16v-9 M9 15L20 4h-5m5 0v5',
    focus:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
    layoutPdf:'M3 7v14h14 M7 3h14v14H7Z',
    layoutCheck:'M4 12l5 5L20 6',
    image:'M3 4h18v16H3zM4 18l5-5 3 3 4-5 5 6M9 9a1 1 0 1 0-2 0 1 1 0 1 0 2 0',
    table:'M3 4h18v16H3zM3 9h18M3 14h18M9 4v16M15 4v16',
    help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3c-1 0-1 1-1 2M12 17h.01',
    clock:'M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v6l3 2',
    
    menu:'M3 6h18M3 12h18M3 18h18',
    undo:'M9 5 5 9l4 4M5 9h10a5 5 0 0 1 0 10H7',
    redo:'M15 5l4 4-4 4M19 9H9a5 5 0 0 0 0 10h8',
    bold:'M7 4h6a4 4 0 0 1 0 8H7zm0 8h7a4 4 0 0 1 0 8H7z',
    italic:'M10 4h9M5 20h9M14 4 10 20',
    find:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0zm-2 5 6 6',
    right:'M4 12h16m-7-7 7 7-7 7',
    left:'M20 12H4m7-7-7 7 7 7',
    download:'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
    more:'M5 12h.5M12 12h.5M19 12h.5',
    code:'m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16',
    list:'M3 5a1 1 0 1 0 2 0a1 1 0 1 0-2 0M3 12a1 1 0 1 0 2 0a1 1 0 1 0-2 0M3 19a1 1 0 1 0 2 0a1 1 0 1 0-2 0M9 5h12M9 12h12M9 19h12',
    files:'M3 5h7l2 3h9v12H3z',
    git:'M6 8v8m0 0c0-6 12 0 12-8M9 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0zm12 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0zM9 19a3 3 0 1 1-6 0 3 3 0 1 1 6 0z',
    save:'M7 18H5a4 4 0 1 1 0-8 7 7 0 0 1 13-2 5 5 0 0 1 0 10h-1M9 15l2 2 5-6',
    down:'m6 9 6 6 6-6', log:'M5 3h10l4 4v14H5zM9 11h6m-6 4h6'
  }
};
function translateDesk() {
  const zh = currentLang === "zh";
  document.documentElement.lang=zh?"zh":"en";
  const account=document.querySelector('#settings-popup .compact-account');
  if(account)account.textContent=zh?'账户设置 ↗':'Account settings ↗';
  const modes = document.querySelectorAll("#paper-mode option");
  modes[0].textContent = zh ? "正文快编" : "Fast · body only";
  modes[1].textContent = zh ? "全文含附录" : "Full · with appendix";
  for (const [tab,glyph] of deskUI.tabGlyphs || []) {
    const title = tab.textContent.trim();
    tab.title = title;
    tab.setAttribute("aria-label",title);
    if (!tab.contains(glyph)) tab.prepend(glyph);
  }
  for (const [el,en,cn] of deskUI.texts) el.textContent = zh ? cn : en;
  for (const [el,en,cn] of deskUI.titles) {
    if(!el.closest('.desk-arrows'))el.title = zh ? cn : en;
    el.setAttribute('aria-label',zh ? cn : en);
  }
}
function placeCompile() {
  if (!document.body.classList.contains('desk')) return;
  const group=document.getElementById('desk-compile');
  if (S.layoutMode === 'editor') document.getElementById('toolbar-project').prepend(group);
  else document.getElementById('pdf-toolbar').prepend(group);
}
function leaveDesk() {
  if (!document.body.classList.contains('desk')) return;
  document.body.classList.remove('desk','focus-mode');
  deskUI.controller.abort();
  deskUI.tabGlyphs=[];
  for (const [el,mark] of deskUI.moves.reverse()) mark.replaceWith(el);
  for (const el of deskUI.nodes) el.remove();
  for (const key of ['moves','nodes','texts','titles']) deskUI[key]=[];
  switchSidebarTab('files');
}
function enterDesk() {
  const by=id=>document.getElementById(id);
  document.body.classList.add('desk');
  document.body.classList.toggle('focus-mode',localStorage.getItem('desk-focus')==='1');
  deskUI.controller=new AbortController();
  const opts={signal:deskUI.controller.signal};
  function create(tag,cls,parent) {
    const el=document.createElement(tag);
    el.className=cls;
    parent.append(el);
    deskUI.nodes.push(el);
    return el;
  }
  function move(el,parent) {
    const mark=document.createComment('desktop');
    el.before(mark);
    deskUI.moves.push([el,mark]);
    parent.append(el);
    return el;
  }
  function icon(el,name) {
    const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
    svg.setAttribute("viewBox","0 0 24 24");
    svg.setAttribute("aria-hidden","true");
    svg.classList.add("desk-icon");
    svg.innerHTML='<path d="'+deskUI.paths[name]+'"/>';
    el.prepend(svg);
    deskUI.nodes.push(svg);
  }
  function label(el,en,zh) {
    const span=create('span','desk-text',el);
    deskUI.texts.push([span,en,zh]);
    return span;
  }
  function button(parent,name,en,zh,onClick,glyph=name) {
    const b=create('button','desk-action '+name,parent);
    if (deskUI.paths[glyph]) icon(b,glyph);
    b.onclick=onClick;
    deskUI.titles.push([b,en,zh]);
    return b;
  }
  let popup;
  function hideChildren(panel){
    for(const sub of panel.querySelectorAll('.sub-menu')){
      sub.hidden=true;
      sub.previousElementSibling.setAttribute('aria-expanded','false');
    }
  }
  function close() {
    if (!popup) return;
    hideChildren(popup.panel);
    popup.panel.hidden=true;
    popup.btn.setAttribute('aria-expanded','false');
    popup=null;
  }
  function menu(btn,side='left') {
    const panel=create('div','desk-menu',document.body);
    panel.hidden=true;
    panel.setAttribute('role','menu');
    btn.setAttribute('aria-haspopup','menu');
    panel.onpointerover=e=>{
      const entry=e.target.closest('button');
      if(entry?.parentNode===panel&&!entry.hasAttribute('aria-haspopup'))hideChildren(panel);
    };
    btn.setAttribute('aria-expanded','false');
    btn.onclick=()=>{
      const same=popup?.panel===panel;
      close();
      if (same) return;
      const rect=btn.getBoundingClientRect();
      panel.querySelectorAll('button').forEach(b=>b.refresh?.());
      panel.hidden=false;
      const y=btn.closest('.rail-bottom,.log-actions')?rect.top-panel.offsetHeight-4:rect.bottom+3;
      const anchor=panel.classList.contains('mode-options')?rect.bottom:y;
      panel.style.top=Math.max(4,Math.min(anchor,innerHeight-panel.offsetHeight-6))+'px';
      const x=panel.classList.contains('compile-options')?btn.parentNode.getBoundingClientRect().left:side==='left'?rect.left:rect.right-panel.offsetWidth;
      panel.style.left=Math.max(6,Math.min(innerWidth-panel.offsetWidth-6,x))+'px';
      btn.setAttribute('aria-expanded','true');
      popup={panel,btn};
    };
    panel.onclick=e=>{if(e.target.closest('button') && popup?.panel===panel) close()};
    return panel;
  }
  document.addEventListener('pointerdown',e=>{
    if (popup && !popup.panel.contains(e.target) && !popup.btn.contains(e.target)) close();
  },opts);
  document.addEventListener('keydown',e=>{
    if (!popup) return;
    const {panel,btn}=popup;
    if(panel.classList.contains('table-chooser')&&e.key.startsWith('Arrow')){
      const cells=[...panel.querySelectorAll('.grid-cell')],index=cells.indexOf(document.activeElement);
      const delta={ArrowUp:-10,ArrowDown:10,ArrowLeft:-1,ArrowRight:1}[e.key];
      cells[index<0?0:Math.max(0,Math.min(99,index+delta))].focus();
      e.stopPropagation();e.preventDefault();return;
    }
    const sub=panel.querySelector('.sub-menu:not([hidden])');
    const active=document.activeElement;
    const entries=[...(sub||panel).querySelectorAll(':scope > button:not(:disabled)')].filter(b=>b.getClientRects().length);
    const index=entries.indexOf(active);
    if(e.key==='Tab'){close();return}
    if(['ArrowUp','ArrowDown'].includes(e.key)){
      const dir=e.key==='ArrowDown'?1:-1;
      entries[(index<0?(dir>0?0:entries.length-1):(index+dir+entries.length)%entries.length)]?.focus();
    }else if(e.key==='Escape'||(sub&&e.key==='ArrowLeft')){
      if(sub){hideChildren(panel);sub.previousElementSibling.focus()}
      else{close();btn.focus()}
    }else if(e.key==='ArrowRight'&&index>=0&&active.hasAttribute('aria-haspopup'))active.click();
    else if(btn.parentNode===menus&&['ArrowLeft','ArrowRight'].includes(e.key)){
      const buttons=[...menus.children];
      const next=buttons[(buttons.indexOf(btn)+(e.key==='ArrowRight'?1:-1)+buttons.length)%buttons.length];
      next.click();next.focus();
    }else return;
    e.stopPropagation();e.preventDefault();
  },{...opts,capture:true});
  window.addEventListener('resize',close,opts);
  // Refit after dragging a pane or resizing the browser, without resetting zoom.
  const container=by('pdf-container');
  let timer;
  const observer=new ResizeObserver(()=>{
    clearTimeout(timer);
    timer=setTimeout(()=>{
      if (!S.pdfDoc || S.pdfPreview!=='pdf' || !container.clientWidth) return;
      const page=container.querySelector('canvas');
      if (!page || Math.abs(page.clientWidth-(container.clientWidth-40)*S.pdfZoom)<2) return;
      renderPDF();
    },240);
  });
  observer.observe(container);
  opts.signal.addEventListener('abort',()=>{observer.disconnect();clearTimeout(timer)});
  
  const top=by('toolbar'), tools=by('toolbar-project'), pdf=by('pdf-toolbar');
  const menus=create('nav','paper-menus',top);
  by('btn-home').after(menus);
  const glyphs={
    'Split view':'box','Editor only':'pencil','PDF only':'layoutPdf','Open PDF in separate tab':'separate','Focus mode':'focus',
    'New file':'doc','New folder':'files','Upload file':'upload','Show version history':'clock',
    'Word count':'list','Download':'download','Settings':'settings','Download PDF':'download',
    'Download source (.zip)':'files','Rename':'pencil','Undo':'undo','Redo':'redo',
    'Find and replace':'find','Figure':'image','Table':'table','Link':'link','Bold':'bold',
    'Italic':'italic','Bulleted list':'list','Documentation':'help','Compiler settings':'settings',
    'Command palette':'code','From computer':'upload','From project files':'files'
  };
  function item(panel,en,cn,fn,key=""){
    const btn=button(panel,"menu-item",en,cn,fn);
    if(['Rename','New file','New folder','Upload file','Clean build files…','Command palette'].includes(en))
      btn.classList.add('requires-edit');
    label(btn,en,cn);
    if(glyphs[en]&&!panel.classList.contains('project-options'))icon(btn,glyphs[en]);
    if(key) create('kbd','key-tip',btn).textContent=key;
    return btn;
  }
  function drop(en,cn) {
    const btn=button(menus,"menubar-item",en,cn);
    if(['Insert','Format'].includes(en))btn.classList.add('requires-edit');
    if(['Edit','Insert','Format'].includes(en))btn.classList.add('source-menu');
    label(btn,en,cn);
    btn.onpointerenter=()=>{if(popup && popup.btn.parentNode===menus && popup.btn!==btn)btn.click()};
    return menu(btn);
  }
  const fileMenu=drop('File','文件'), editMenu=drop('Edit','编辑'), insertMenu=drop('Insert','插入'),
    viewMenu=drop('View','视图'), formatMenu=drop('Format','格式'), helpMenu=drop('Help','帮助');
  function trigger(id) { return ()=>by(id).click(); }
  const projectTitle=by("project-name");
  if(location.hash!=='#projects')document.title = S.projectName;
  const project=button(by('toolbar-project-name'),'down','Project menu','项目菜单');
  move(projectTitle,project);
  const tr=(en,cn)=>currentLang==='zh'?cn:en;
  const divider=p=>create('hr','menu-rule',p);
  function choice(panel,en,cn,action,checked,disabled=()=>false) {
    const b=item(panel,en,cn,action);
    b.setAttribute('role','menuitemcheckbox');
    b.refresh=()=>{
      b.setAttribute('aria-checked',String(checked()));
      b.disabled=disabled();
    };
  }
  function submenu(panel,en,cn) {
    const b=item(panel,en,cn,null,'›');
    b.setAttribute('aria-haspopup','menu');
    b.setAttribute('aria-expanded','false');
    const child=create('div','desk-menu sub-menu',panel);
    child.hidden=true;
    child.setAttribute('role','menu');
    function expand(focus){
      hideChildren(panel);
      child.hidden=false;
      b.setAttribute('aria-expanded','true');
      const r=b.getBoundingClientRect();
      child.style.left=(r.right+child.offsetWidth+10>innerWidth?r.left-child.offsetWidth:r.right)+'px';
      child.style.top=Math.max(5,Math.min(r.top-6,innerHeight-child.offsetHeight-6))+'px';
      if(focus)child.querySelector('button')?.focus();
    }
    b.onclick=ev=>{ev.stopPropagation();expand(!ev.detail)};
    b.onpointerenter=e=>{if(e.pointerType==='mouse' && child.hidden)expand(false)};
    return child;
  }
  const projectMenu=menu(project,'right');
  projectMenu.classList.add('project-options');
  function fitProjectTitle(){
    const left=menus.getBoundingClientRect().right+10;
    const right=tools.getBoundingClientRect().left-10;
    const middle=Math.max(left,Math.min(innerWidth/2,right));
    const width=Math.min(2*Math.min(middle-left,right-middle),innerWidth*.45);
    project.parentElement.style.maxWidth=Math.max(0,width)+'px';
    project.parentElement.style.left=middle+'px';
  }
  const titleSize=new ResizeObserver(fitProjectTitle);
  for(const node of [top,menus,tools])titleSize.observe(node);
  opts.signal.addEventListener('abort',()=>{
    titleSize.disconnect();
    by('toolbar-project-name').style.removeProperty('max-width');
    by('toolbar-project-name').style.removeProperty('left');
  });
  function displayTitle() {
    projectTitle.textContent=dashboard.titleFor(S.projectName);
    document.title=projectTitle.textContent;
  }
  displayTitle();
  document.addEventListener('display-name-change',displayTitle,opts);
  const zip=trigger('btn-export-zip'), getPdf=()=>download.click();
  item(projectMenu,'Download as PDF','下载为 PDF',getPdf);
  item(projectMenu,'Download as source (.zip)','下载源码 (.zip)',zip);
  divider(projectMenu);
  item(projectMenu,'Make a copy','创建副本',dashboard.copyCurrent);
  item(projectMenu,'Rename','重命名',()=>{
    const input=create('input','rename-title',project.parentNode);
    input.maxLength=150;
    input.value=projectTitle.textContent;
    input.title=tr('Project display name','项目显示名称');
    project.style.display='none';
    input.onblur=()=>{input.remove();project.style.display='';displayTitle()};
    input.onkeydown=e=>{
      e.stopPropagation();
      if(e.key==='Enter'&&!e.isComposing){
        localStorage.setItem('desk-title-'+S.projectName,input.value.trim());input.blur();
      }else if(e.key==='Escape')input.blur();
    };
    input.select();
  });
  const dialog=by('settings-title').parentNode;
  const shell=create('div','pref-shell',dialog),nav=create('nav','pref-nav',shell);
  const pages=new Map(),syncPreferences=[];
  Object.assign(deskUI.paths,{
    prefGear:'M10 2h4l.6 2.6 2.4 1.4 2.6-.8 2 3.5-2 1.9v2.8l2 1.9-2 3.5-2.6-.8-2.4 1.4L14 22h-4l-.6-2.6L7 18l-2.6.8-2-3.5 2-1.9v-2.8l-2-1.9 2-3.5L7 6l2.4-1.4zM16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
    prefBell:'M4 17h16l-2-3V9a6 6 0 0 0-12 0v5zM12 3V1M10 20a2 2 0 0 0 4 0',
    prefSpell:'M3 15 8 3l5 12M5 11h6M12 18l3 3 7-8',
    prefRefs:'M4 3h16v18H4a2 2 0 0 1 0-4h16M2 19V5q0-2 2-2M9 3v9l3-2 3 2V3',
    prefCode:'M8 6l-6 6 6 6m8-12 6 6-6 6',
    prefPdf:'M6 2h15v15H6zM2 6v15h15M9 8v5m0-5h2v2H9m5-2v5m0-5h2v5h-2m5-5h-1v5m0-3h1',
    prefBrush:'M10 14L19 3q3-2 2 2L12 16zM9 15c-6-1-3 5-7 6 8 1 10-3 7-6z'
  });
  function showPreferences(key){
    for(const [name,{tab,page}] of pages){
      page.hidden=name!==key;
      tab.setAttribute('aria-pressed',String(!page.hidden));
      if(!page.hidden)page.scrollTop=0;
    }
    syncPreferences.forEach(sync=>sync());
    by('settings-popup').classList.toggle('appearance-open',key==='appearance');
  }
  function section(key,glyph,en,cn){
    const tab=button(nav,glyph,en,cn,()=>showPreferences(key));
    label(tab,en,cn);
    const page=create('section','pref-page',shell);
    page.dataset.section=key;
    tab.dataset.tab=key;pages.set(key,{page,tab});return page;
  }
  const prefs=section('editor','prefCode','Editor','编辑器');
  const spelling=section('spelling','prefSpell','Spelling and language','拼写和语言');
  const prefsCompiler=section('compiler','prefPdf','Compiler','编译器');
  const references=section('references','prefRefs','References','参考文献');
  const appearance=section('appearance','prefBrush','Appearance','外观');
  const notifications=accountRoot.workspace?section('notifications','prefBell','Project notifications','项目通知'):null;
  const advanced=accountRoot.workspace?prefs:section('advanced','settings','Local settings','本地设置');
  if(accountRoot.workspace){
    const accountTab=button(nav,'prefGear','Account settings','账户设置',()=>window.open('/user/settings','_blank','noopener'));
    label(accountTab,'Account settings','账户设置');
    accountTab.classList.add('account-link');
    icon(accountTab,'separate');accountTab.append(accountTab.firstChild);
  }
  const legacy=create('div','pref-legacy',shell);legacy.hidden=true;
  for(const id of ['autosave-select','lang-select','theme-select','highlight-select','fontsize-select'])move(by(id).parentNode,legacy);
  function setting(page,en,cn,hint,zh){
    const row=create('label','pref-row',page);
    const copy=create('span','pref-copy',row);
    label(copy,en,cn);
    if(hint)label(create('small','',copy),hint,zh);
    return row;
  }
  function prefToggle(row,key,apply=refreshEditorOptions){
    const box=create('input','pref-check',row);box.type='checkbox';box.id='pref-'+key;
    box.checked=prefEnabled(key);
    box.onchange=()=>{localStorage.setItem('desk-'+key,box.checked?'1':'0');apply(box.checked)};
    return box;
  }
  function choose(row,key,values,apply){
    const select=create('select','pref-select',row);select.id='pref-'+key;
    for(const [value,en,zh] of values){
      const option=new Option(en,value);select.add(option);
      if(zh)deskUI.texts.push([option,en,zh]);
    }
    const saved=localStorage.getItem('desk-'+key);
    if(values.some(([v])=>v===saved))select.value=saved;
    else if(key==='font')select.value='lucida';
    else if(key==='leading')select.value='1.4';
    select.onchange=()=>{localStorage.setItem('desk-'+key,select.value);apply(select.value)};
    return select;
  }
  const heading=(page,en,cn)=>label(create('div','pref-heading',page),en,cn);
  prefToggle(setting(prefs,'Auto-complete','自动补全','Suggests code completions while typing','输入时显示代码补全建议'),'complete');
  const bracketPref=prefToggle(setting(prefs,'Auto-close brackets','自动闭合括号','Automatically insert closing brackets and parentheses','自动插入配对的括号'),'brackets');
  const steady=create('input','pref-check',setting(prefs,'Non-blinking cursor','固定光标','Reduces visual distraction by keeping the cursor solid','编辑时保持光标常亮'));
  steady.type='checkbox';steady.id='pref-steady';
  steady.checked=localStorage.getItem('desk-steady')==='1';
  const updateSteady=()=>by('editor-container').classList.toggle('steady-cursor',steady.checked);
  steady.onchange=()=>{localStorage.setItem('desk-steady',steady.checked?'1':'0');updateSteady()};
  updateSteady();
  prefToggle(setting(prefs,'Code check','代码检查','Enables real-time syntax checking in the editor','在编辑器中实时检查语法'),'check');
  const keys=choose(setting(prefs,'Keybindings','按键绑定','Work in Vim or Emacs emulation mode','使用 Vim 或 Emacs 模拟模式'),'keymap',[['none','None','无'],['vim','Vim'],['emacs','Emacs']],async mode=>{
    keys.disabled=true;
    try{await loadKeys(mode);refreshEditorOptions()}
    catch{keys.value=keyModeName||'none';localStorage.setItem('desk-keymap',keys.value);showToast(tr('Could not load keybindings','无法加载按键绑定'),'error')}
    finally{keys.disabled=false}
  });
  const native=create('iframe','native-preview',by('pdf-pane'));native.title='PDF';native.hidden=true;
  let nativeUrl,nativeRequest=0;
  function clearNative(){
    native.hidden=true;native.removeAttribute('src');
    if(nativeUrl)URL.revokeObjectURL(nativeUrl);
    nativeUrl=null;
  }
  opts.signal.addEventListener('abort',clearNative,{once:true});
  async function updateViewer(choice){
    const ticket=++nativeRequest;
    const available=navigator.pdfViewerEnabled!==false;
    if(!available&&choice==='browser'){
      by('pref-viewer').value='internal';
      localStorage.setItem('desk-viewer','internal');
      showToast(tr('Browser PDF viewing is unavailable. Using Everleaf.','浏览器未启用内置 PDF 查看器，已切回 Everleaf。'),'warn');
    }
    const active=available&&localStorage.getItem('desk-viewer')==='browser'&&S.pdfDoc&&S.pdfUrl&&S.pdfPreview==='pdf';
    clearNative();
    if(!active)return;
    const doc=S.pdfDoc;
    try{
      const blob=await displayedPdfBlob(doc);
      if(ticket!==nativeRequest||doc!==S.pdfDoc||opts.signal.aborted)return;
      nativeUrl=URL.createObjectURL(blob);
      native.src=nativeUrl;native.hidden=false;
    }catch{
      if(ticket===nativeRequest&&doc===S.pdfDoc&&!opts.signal.aborted)showToast(t('pdf_error'),'warn');
    }
  }
  const viewerSelect=choose(setting(prefs,'PDF Viewer','PDF 查看器'),'viewer',[['internal','Everleaf'],['browser','Browser','浏览器']],updateViewer);
  if(navigator.pdfViewerEnabled===false)viewerSelect.value='internal';
  document.addEventListener('preview-change',updateViewer,opts);updateViewer();
  const viewerAccess=()=>team.room()?.access==='view';
  const mainBib=create('select','',setting(references,'Main bibliography file for this project','此项目的主参考文献文件',
    'New references are saved to the .bib file you select here. If your project doesn’t have one yet, add a .bib file to choose it.',
    '新添加的参考文献默认保存到此文件。添加文献时也可以选择其他 .bib 文件。'));
  mainBib.id='pref-bibliography';
  mainBib.onchange=()=>{if(!viewerAccess())localStorage.setItem(optionKey('bibliography'),mainBib.value)};
  syncPreferences.push(()=>{
    const bib=(S.files||[]).filter(path=>path.endsWith('.bib')&&!path.startsWith('build/'));
    const saved=localStorage.getItem(optionKey('bibliography'));
    mainBib.disabled=viewerAccess();
    mainBib.closest('.pref-row').hidden=!mainBib.disabled&&!bib.length;
    mainBib.replaceChildren(new Option(tr('Automatic','自动选择'),''),...bib.map(path=>new Option(path,path)));
    mainBib.value=bib.includes(saved)?saved:'';
  });
  const refs=create('button','pref-link',setting(references,'Reference search','文献搜索','Choose how you search your references','选择文献搜索方式'));
  label(refs,'Settings','设置');
  const refOptions=create('div','pref-details',references);refOptions.hidden=true;
  refs.onclick=()=>{refOptions.hidden=!refOptions.hidden;refs.setAttribute('aria-expanded',String(!refOptions.hidden))};
  choose(setting(refOptions,'Search by','搜索范围'),'references',[['all','Key and title','引用键和标题'],['key','Key only','仅引用键']],()=>{});
  heading(spelling,'Spellcheck','拼写检查');
  const english=[['en-US','English (American)','英语（美国）'],['en-GB','English (British)','英语（英国）']];
  choose(setting(spelling,'Spellcheck language','拼写检查语言'),'spell',[...english,['de','Deutsch'],['fr','Français'],['es','Español'],['off','Off','关闭']],refreshEditorOptions);
  function terms(key,en,cn,hint,zh){
    const edit=create('button','pref-link',setting(spelling,en,cn,hint,zh));
    label(edit,'Edit','编辑');edit.onclick=()=>editTerms('desk-'+key,tr(en,cn),tr);
  }
  terms('dictionary','Dictionary','词典','Edit your custom dictionary for writing suggestions','编辑写作建议使用的自定义词典');
  const suggestionsHeading=heading(spelling,'Language suggestions','语言建议').parentNode;
  if(accountRoot.workspace){
    const ai=create('input','pref-check',setting(spelling,'AI language suggestions','AI 语言建议'));
    ai.type='checkbox';ai.id='pref-ai-language';
    const openProof=()=>{
      by('btn-settings-close').click();switchSidebarTab('assistant');modelAssistant(team,S,tr,null,true);
    };
    ai.onchange=()=>{if(ai.checked){ai.checked=false;openProof()}else configureProofreading(null,null)};
    choose(setting(spelling,'English preference for AI suggestions','AI 建议的英语偏好'),'english',english,()=>{
      refreshProofreading(S.projectName);
    });
    const modelBtn=create('button','pref-link model-pref',setting(spelling,'Model','模型'));
    modelBtn.onclick=openProof;
    const sync=()=>{ai.checked=activeFor(S.projectName);modelBtn.textContent=proofModel()||tr('Configure ModelScope','配置魔搭模型')};
    syncPreferences.push(sync);document.addEventListener('proofread-settings',sync,opts);
  }
  terms('blocked','Blocked language suggestions','屏蔽的语言建议');
  prefToggle(setting(spelling,'Local writing suggestions','本地写作建议','Check common English issues locally','在浏览器内检查常见英文用法'),'writing');
  const preview=prefToggle(setting(prefs,'Preview editor tabs','预览编辑器标签','Tabs open in preview mode until you interact with them','与标签互动前以预览模式打开'),'preview-tabs',()=>pinPreview(previewTab));
  prefs.insertBefore(preview.closest('.pref-row'),keys.closest('.pref-row'));
  heading(prefs,'Tools','工具');
  prefToggle(setting(prefs,'Equation preview','公式预览','Show live equation previews while typing','输入时实时预览公式'),'equation',()=>{});
  equationPreview(S,opts,()=>prefEnabled('equation'));
  if(accountRoot.workspace){
    const quick=on=>document.body.classList.toggle('hide-selection-tools',!on);
    quick(prefToggle(setting(prefs,'Show quick actions on text selection','选择文本时显示快捷操作'),'quick',quick).checked);
    heading(prefs,'AI assistance','AI 辅助');
    prefToggle(setting(prefs,'AI shortcut on empty lines','空行 AI 快捷键','Press Space to open the AI assistant','在空行按空格键打开 AI 助手'),'ai-space',()=>{});
    heading(prefs,'Storage','保存');
    const buttons=[];
    for(const [value,en,cn,hint,zh] of [
      ['all','All project activity','所有项目动态','Notify me about comments and tracked changes.','有新评论或修订时通知我。'],
      ['mentions','Mentions and review updates','提及和审阅更新','Notify me about @mentions and updates to my comments and suggestions.','有人提及我或处理我的评论和建议时通知我。'],
      ['off','Off','关闭','You won’t be notified about this project.','不接收此项目的通知。']
    ]){
      const row=setting(notifications,en,cn,hint,zh);
      const radio=create('input','activity-choice',row);radio.type='radio';radio.name='activity';radio.value=value;row.prepend(radio);
      radio.onchange=()=>localStorage.setItem(optionKey('notifications'),value);buttons.push(radio);
    }
    syncPreferences.push(()=>{for(const r of buttons)r.checked=r.value===(localStorage.getItem(optionKey('notifications'))||'all')});
    label(notifications,'In-app notifications while this project is open.','打开此项目时在编辑器内显示通知。');
    watchActivity({S,team,api,tr,toast:showToast,opts});
  }
  move(by('main-file-select'),setting(prefsCompiler,'Main document','主文档','The primary file for compiling your project. You can also right-click a file to set it as main.','用于编译项目的主文件。也可右键点击文件将其设为主文档。'));
  const engine=move(by('engine-select'),setting(prefsCompiler,'Compiler','编译器','The LaTeX engine used for compiling','编译所用的 LaTeX 引擎'));
  for(const opt of engine.options)opt.textContent=({latexmk:'pdfLaTeX',latex:'LaTeX',pdflatex:'pdfLaTeX',lualatex:'LuaLaTeX',xelatex:'XeLaTeX'})[opt.value]||opt.textContent;
  const version=create('select','',setting(prefsCompiler,'TeX Live version','TeX Live 版本','The version of TeX Live used for compiling','用于编译的 TeX Live 版本'));
  version.id='texlive-version';
  let versionSaving=false;
  const syncVersion=()=>{
    version.closest('.pref-row').hidden=!viewerAccess()&&(!!S.useDocker||!S.texVersions?.length);
    if(versionSaving)return;
    version.replaceChildren(...(S.texVersions||[]).map(year=>new Option(year,year)));
    if(!version.options.length&&viewerAccess())version.add(new Option(S.texVersion||tr('Default','默认'),S.texVersion||''));
    version.value=S.texVersion||version.options[0]?.value||'';
    version.disabled=!!(S.compiling||S.texVersions?.length<2||(team.room()&&team.room().access!=='owner'));
  };
  syncPreferences.push(syncVersion);
  version.onchange=async()=>{
    if(version.disabled||viewerAccess())return syncVersion();
    const previous=S.texVersion;
    S.texVersion=version.value;
    versionSaving=version.disabled=true;
    try{
      await savePreference('texlive',S.texVersion,previous,value=>{S.texVersion=value});
    }finally{versionSaving=false;syncVersion()}
  };
  const draft=create('input','pref-check',setting(prefsCompiler,'Skip images (draft mode)','跳过图片（草稿模式）','Leaves images out of the compiled PDF so drafts build faster. Images appear as placeholder boxes.','编译时用占位框替代图片，加快草稿编译。'));
  draft.type='checkbox';
  const halt=create('input','pref-check',setting(prefsCompiler,'Stop on first error','遇到首个错误时停止','Stops compiling after the first error so you can fix issues one at a time','遇到第一个错误时停止编译，便于逐个修复'));
  const auto=create('input','pref-check',setting(prefsCompiler,'Auto compile','自动编译','Automatically recompiles the project as you edit','编辑时自动重新编译项目'));
  halt.type=auto.type='checkbox';
  const sizeMain=()=>{const main=by('main-file-select');main.title=main.value;main.style.setProperty('--name-width',main.value.length)};
  by('main-file-select').addEventListener('change',sizeMain,opts);
  document.addEventListener('compiler-preferences',()=>{
    sizeMain();
    if(!viewerAccess())auto.checked=!!S.autoCompile;
  },opts);
  document.addEventListener('compile-state',()=>{if(by('settings-popup').classList.contains('open'))syncPreferences.forEach(fn=>fn())},opts);
  syncPreferences.push(()=>{
    sizeMain();
    const viewer=viewerAccess();
    draft.checked=viewer?!!viewerBuild?.prefs.draft:compileOption('draft');
    halt.checked=viewer?!!viewerBuild?.prefs.halt:compileOption('halt');
    auto.checked=viewer?!!viewerBuild?.prefs.auto:!!S.autoCompile;
    halt.disabled=draft.disabled=!viewer&&!!(S.compiling||S.useDocker);
  });
  draft.onchange=()=>{
    if(viewerAccess())return viewerBuild.set('draft',draft.checked);
    localStorage.setItem(optionKey('draft'),draft.checked?'1':'0');
    compile();
  };
  halt.onchange=()=>{if(viewerAccess())return viewerBuild.set('halt',halt.checked);localStorage.setItem(optionKey('halt'),halt.checked?'1':'0')};
  auto.onchange=()=>{
    if(viewerAccess())return viewerBuild.set('auto',auto.checked);
    if(S.autoCompile!==auto.checked)by('auto-compile-toggle').click();
    if(!auto.checked)clearTimeout(S.autoCompileTimer);
  };
  move(by('theme-select'),setting(appearance,'Overall theme','整体主题','The Everleaf color scheme','界面的配色方案'));
  move(by('highlight-select'),setting(appearance,'Editor theme','编辑器主题','The code editor color scheme','代码编辑器的配色方案'));
  for(const [mode,en,cn,hint,zh] of [
    ['light','Light editor theme','浅色编辑器主题','The code editor color scheme for light mode','系统处于浅色模式时的编辑器配色'],
    ['dark','Dark editor theme','深色编辑器主题','The code editor color scheme for dark mode','系统处于深色模式时的编辑器配色']
  ])create('select','editor-choice',setting(appearance,en,cn,hint,zh)).id='editor-'+mode+'-theme';
  renderHighlightOptions();
  const invert=on=>document.documentElement.classList.toggle('invert-pdf',on);
  invert(prefToggle(setting(appearance,'Dark mode PDF preview','深色模式 PDF 预览','Invert PDF preview colors when in dark mode','在深色模式下反转 PDF 预览颜色'),'invert',invert).checked);
  move(by('fontsize-select'),setting(appearance,'Editor font size','编辑器字号'));
  for(const [key,en,zh,values] of [
    ['font','Editor font family','编辑器字体',[['Default','Default','默认'],['monaco','Monaco / Menlo / Consolas'],['lucida','Lucida / Source Code Pro'],['opendyslexicmono','OpenDyslexic Mono']]],
    ['leading','Editor line height','编辑器行高',[['Default','Default','默认'],['1.2','Compact','紧凑'],['1.4','Normal','正常'],['1.6','Wide','宽松']]]
  ]){
    const saved=localStorage.getItem('desk-'+key);
    if((key==='font'?['Menlo','Monaco','Courier New']:['1.8','2']).includes(saved))values.push([saved,saved]);
    const fonts={monaco:'Monaco, Menlo, Consolas',lucida:'"Lucida Console", "Source Code Pro"',opendyslexicmono:'"OpenDyslexic Mono"'};
    const apply=value=>{
      const root=by('editor-container');
      root.classList.toggle('custom-'+key,value!=='Default');
      root.style.setProperty('--desk-'+key,fonts[value]||value);
      for(const {view} of S.editors.values())view.requestMeasure();
    };
    apply(choose(setting(appearance,en,zh),key,values,apply).value);
  }
  move(by('lang-select'),setting(spelling,'Language','界面语言'));
  move(by('autosave-select'),setting(advanced,'Auto save','自动保存'));
  move(by('paper-mode'),legacy);
  if(!accountRoot.workspace)heading(advanced,'Server','服务器');
  for(const el of [...dialog.children]){
    if(el.matches('.settings-popup-item,.settings-api,.settings-collapsible'))move(el,accountRoot.workspace?legacy:advanced);
  }
  function syncPreferenceAccess(){
    const viewer=viewerAccess();
    by('main-file-select').disabled=engine.disabled=viewer;
    if(localStorage.getItem('desk-brackets')===null)bracketPref.checked=!viewer;
    for(let row=suggestionsHeading;row;row=row.nextElementSibling)row.hidden=viewer;
    renderHighlightOptions();
    if(viewer&&notifications&&!notifications.hidden)showPreferences('editor');
    else syncPreferences.forEach(sync=>sync());
  }
  document.addEventListener('track-access',syncPreferenceAccess,opts);
  syncPreferenceAccess();
  showPreferences('editor');
  by('btn-settings').addEventListener('click',()=>{showPreferences('editor');pages.get('editor').tab.focus()},opts);
  by('engine-select').addEventListener('change',e=>{
    const previous=selectedEngine;
    selectedEngine=e.target.value;
    savePreference('engine',selectedEngine,previous,value=>{selectedEngine=e.target.value=value});
  },opts);
  function compilerSettings(){by('btn-settings').click();showPreferences('compiler')}
  const hidden=create('div','legacy-controls',tools);
  hidden.hidden=true;
  for(const id of ['btn-export-zip','btn-clean','auto-compile-label','compile-badge'])move(by(id),hidden);
  fileMenu.classList.add('file-actions');
  editMenu.classList.add('edit-actions');
  const copyRow=item(fileMenu,'Make a copy','创建副本',null);
  copyRow.disabled=true;
  item(fileMenu,"New file","新建文件",trigger("btn-new-file"));
  item(fileMenu,"New folder","新建文件夹",trigger("btn-new-folder"));
  item(fileMenu,"Upload file","上传文件",trigger("btn-upload-file"));
  divider(fileMenu);
  item(fileMenu,"Show version history","查看版本历史",()=>history.click());
  item(fileMenu,"Word count","字数统计",trigger("btn-wordcount"));
  divider(fileMenu);
  const downloads=submenu(fileMenu,'Download','下载');
  item(downloads,'Source (.zip)','源码包 (.zip)',zip);
  item(downloads,'PDF','PDF',getPdf);
  divider(fileMenu);
  item(fileMenu,"Settings","设置",trigger("btn-settings"));
  const undoRow=item(editMenu,"Undo","撤销",()=>edit(undo),MOD+" Z");
  const redoRow=item(editMenu,"Redo","重做",()=>edit(redo),MOD+" Y");
  divider(editMenu);
  const replaceRow=item(editMenu,"Find and replace","查找和替换",()=>edit(openSearchPanel),keybindingLabel("find"));
  const findRow=item(editMenu,'Find','查找',()=>edit(openSearchPanel),keybindingLabel('find').replace('⌘+','⌘'));
  const selectRow=item(editMenu,"Select all","全选",()=>edit(selectAll),MOD+" A");
  function updateActionMenus(){
    const viewer=team.room()?.access==='view';
    copyRow.hidden=findRow.hidden=!viewer;
    replaceRow.hidden=viewer;
    undoRow.disabled=redoRow.disabled=viewer;
    for(const [row,key] of [[undoRow,'Z'],[redoRow,'Y'],[selectRow,'A']]){
      row.querySelector('kbd').textContent=MOD+(viewer?(isMac?'':'+'):' ')+key;
    }
  }
  function pick(en,cn,options,insert){
    if(en==='Symbol'){
      showModal(tr('Insert symbol','插入符号'),'<input id="symbol-query" type="search"><div class="symbol-matrix"></div><div class="symbol-hint"></div>',[{label:t('cancel'),action:closeModal}]);
      const input=by('symbol-query'),matrix=document.querySelector('.symbol-matrix'),hint=document.querySelector('.symbol-hint');
      input.placeholder=tr('Search by symbol or LaTeX command','搜索符号或 LaTeX 命令');
      const draw=()=>{
        matrix.replaceChildren();hint.textContent='';
        for(const [key,name] of options){
          if(!name.toLowerCase().includes(input.value.trim().toLowerCase()))continue;
          const b=document.createElement('button');
          b.textContent=name.split(' ')[0];b.title=key;b.setAttribute('aria-label',key);
          b.onfocus=b.onpointerenter=()=>hint.textContent=key;
          b.onclick=()=>{closeModal();insert(key)};matrix.append(b);
        }
        if(!matrix.childElementCount)hint.textContent=tr('No matching symbols','未找到符号');
      };
      input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)matrix.firstChild?.click()};
      input.oninput=draw;draw();input.focus();return;
    }
    showModal(tr(en,cn),'<input type="search" id="pick-filter" autofocus><select id="pick-options" size="8"></select>',[
      {label:t('cancel'),action:closeModal},
      {label:insert===openFile?t('open'):tr('Insert','插入'),primary:true,action:accept}
    ]);
    const filter=by('pick-filter'), list=by('pick-options');
    filter.placeholder=tr('Search…','搜索…');
    function accept(){if(list.value){closeModal();insert(list.value)}}
    filter.oninput=()=>{
      list.replaceChildren();
      for(const [key,description] of options){
        if(description.toLowerCase().includes(filter.value.toLowerCase()))list.add(new Option(description,key));
      }
      list.selectedIndex=0;
      by('modal-actions').querySelector('.primary').disabled=!list.options.length;
    };
    filter.oninput();filter.focus();
    list.ondblclick=accept;
    filter.onkeydown=list.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();accept()}};
  }
  function mathOptions(math){
    item(math,'Inline math','行内公式',()=>wrap('$','$'));
    item(math,'Display math','独立公式',()=>wrap('\\[\n  ','\n\\]'));
  }
  mathOptions(submenu(insertMenu,'Math','数学公式'));
  const symbols=()=>pick('Symbol','符号','α alpha,β beta,γ gamma,δ delta,ε epsilon,θ theta,λ lambda,μ mu,π pi,σ sigma,φ phi,ω omega,Σ Sigma,Δ Delta,Ω Omega,∞ infty,∑ sum,∏ prod,∫ int,≤ leq,≥ geq,≠ neq,≈ approx,± pm,× times,→ rightarrow,∈ in,∀ forall,∃ exists'.split(',').map(x=>['\\'+x.split(' ')[1],x.replace(' ','  \\')]),key=>wrap(key,' '));
  item(insertMenu,'Symbol','符号',symbols);
  const figure=submenu(insertMenu,'Figure','图片');
  function insertFigure(path){
    wrap('\\begin{figure}[ht]\n  \\centering\n  \\includegraphics[width=\\linewidth]{'+path+'}\n  \\caption{','}\n\\end{figure}');
  }
  item(figure,'From computer','从本机上传',()=>{
    const input=document.createElement('input');
    input.type='file';input.accept='.jpg,.jpeg,.pdf,.png';
    const view=S.editorView,epoch=projectEpoch,send=createUploader('');
    if(!view||!treeWritable())return;
    const {doc,selection}=view.state;
    input.onchange=async()=>{
      const image=input.files[0];
      if(!image||epoch!==projectEpoch)return;
      if(!/^[-\w. ]+\.(png|jpe?g|pdf)$/i.test(image.name))return showToast(tr('Choose a new, simple filename','请选择未被使用的简单文件名'),'warn');
      try{
        await send([{file:image,path:image.name}],new AbortController().signal);
        if(epoch!==projectEpoch)return;
        if(treeWritable()&&view===S.editorView&&doc===view.state.doc&&selection.eq(view.state.selection)&&S.files.includes(image.name))insertFigure(image.name);
        else showToast(tr('Uploaded. Insert from project files.','已上传，请从项目文件插入。'));
      }catch(e){if(epoch===projectEpoch)showToast(e.message,'error')}
    };
    input.click();
  });
  item(figure,'From project files','从项目文件选择',()=>pick('Figure','图片',S.files.filter(p=>/\.(jpe?g|pdf|png)$/i.test(p)&&!p.startsWith('build/')).map(p=>[p,p]),insertFigure));
  const table=()=>{
    if(tableButton.offsetWidth)tableButton.click();
    else{
      tableButton.click();
      const rect=bar.querySelector('.more').getBoundingClientRect();
      grid.style.top=(rect.bottom+4)+'px';
      grid.style.left=Math.max(5,rect.right-grid.offsetWidth)+'px';
    }
  };
  item(insertMenu,'Table','表格',table);
  const citation=()=>pick('Citation','文献引用',(S.projectSymbols?.citations||[]).map(c=>[c.key,localStorage.getItem('desk-references')==='key'?c.key:c.key+'  '+(c.title||'')]),key=>wrap('\\citep{'+key+'}',''));
  const reference=()=>pick('Cross-reference','交叉引用',(S.projectSymbols?.labels||[]).map(l=>[l.key,l.key]),key=>wrap('\\ref{'+key+'}',''));
  item(insertMenu,'Citation','文献引用',citation);
  function insertLink(){
    const view=S.editorView;if(!view||viewing)return;
    const original=view.state.selection.main;
    showModal(tr('Insert link','插入链接'),'<label id="link-text-caption" for="link-text"></label><input type="text" id="link-text"><label id="link-address-caption" for="link-address"></label><input id="link-address" type="url" placeholder="https://">',[
      {label:t('cancel'),action:closeModal},
      {label:tr('Insert','插入'),primary:true,action:()=>{
        const url=by('link-address').value.trim(),title=by('link-text').value.trim();
        if(!url||/[{}\\\s]/.test(url)){by('link-address').focus();return}
        const insert=title?'\\href{'+url+'}{'+title+'}':'\\url{'+url+'}';
        closeModal();
        view.dispatch(view.state.replaceSelection(insert),{userEvent:'input',scrollIntoView:true});view.focus();
      }}
    ]);
    by('link-text-caption').textContent=tr('Text to display','显示文字');
    by('link-address-caption').textContent=tr('Link address','链接地址');
    by('link-text').value=view.state.sliceDoc(original.from,original.to);
    by('link-address').focus();
  }
  item(insertMenu,'Link','链接',insertLink);
  item(insertMenu,'Cross-reference','交叉引用',reference);
  for(const [en,cn,cmd] of [['Bold','加粗','textbf'],['Italic','斜体','textit']])
    item(formatMenu,en,cn,()=>edit(v=>formatSelection(v,cmd)),MOD+(cmd==='textbf'?' B':' I'));
  divider(formatMenu);
  item(formatMenu,'Bulleted list','无序列表',()=>wrap('\\begin{itemize}\n  \\item ','\n\\end{itemize}'));
  item(formatMenu,'Numbered list','有序列表',()=>wrap('\\begin{enumerate}\n  \\item ','\n\\end{enumerate}'));
  item(formatMenu,'Increase indentation','增加缩进',()=>edit(indentMore));
  item(formatMenu,'Decrease indentation','减少缩进',()=>edit(indentLess));
  divider(formatMenu);
  label(formatMenu,'Paragraph styles','段落样式');
  function addStyles(panel){
    for(const [en,cn,cmd] of [['Normal text','正文',''],['Section','节','section'],['Subsection','小节','subsection'],['Subsubsection','子小节','subsubsection'],['Paragraph','段落','paragraph'],['Subparagraph','子段落','subparagraph']])
      item(panel,en,cn,()=>edit(v=>{
        const {from}=v.state.selection.main,line=v.state.doc.lineAt(from);
        const match=line.text.match(/^(\s*)\\(?:section|subsection|subsubsection|paragraph|subparagraph)\*?\{(.*)\}$/);
        if(match){
          v.dispatch({changes:{from:line.from,to:line.to,insert:match[1]+(cmd?'\\'+cmd+'{'+match[2]+'}':match[2])}});
        }else if(cmd){
          const range=v.state.selection.main;
          if(range.empty&&line.text.trim()){
            const indent=line.text.match(/^\s*/)[0].length;
            const start=line.from+indent,prefix='\\'+cmd+'{';
            v.dispatch({changes:{from:start,to:line.to,insert:prefix+line.text.slice(indent)+'}'},selection:{anchor:line.to+prefix.length},userEvent:'input'});
          }else wrap('\\'+cmd+'{','}');
        }
      }));
  }
  addStyles(formatMenu);
  item(helpMenu,'Keyboard shortcuts','键盘快捷键',trigger('btn-shortcuts'),keybindingLabel('shortcuts'));
  item(helpMenu,'Source code','源代码',()=>window.open('https://github.com/Deep-X-Learning/everleaf','_blank','noopener,noreferrer'));
  item(helpMenu,'Documentation','使用文档',()=>window.open('https://docs.overleaf.com/','_blank','noopener,noreferrer'));
  by('btn-compile').title=keybindingLabel('compile')+' / '+keybindingLabel('save');
  const save=by('btn-save');
  icon(save,'save');
  const layouts=button(tools,'box','Layout','布局');
  const layoutMenu=menu(layouts,'right');
  layoutMenu.classList.add('layout-options');
  for(const p of [layoutMenu,viewMenu]){
    label(p,'Layout options','布局选项');
    for(const [en,cn,mode] of [['Split view','分屏视图','split'],['Editor only','仅编辑器','editor'],['PDF only','仅 PDF','pdf'],['Open PDF in separate tab','在新标签页打开 PDF','detach'],['Focus mode','专注模式','focus']]){
      if(mode==='focus')divider(p);
      const entry=item(p,en,cn,()=>runLayout(mode));
      entry.dataset.layoutAction=mode;
      if(mode!=='detach')entry.setAttribute('role',mode==='focus'?'menuitemcheckbox':'menuitemradio');
      const hint=create('kbd','key-tip',entry);
      entry.refresh=()=>{
        const active=mode==='focus'?document.body.classList.contains('focus-mode'):(S.layoutMode||'split')===mode;
        if(mode!=='detach')entry.setAttribute('aria-checked',String(active));
        const symbol=entry.querySelector('path');
        symbol.setAttribute('d',deskUI.paths[active?'layoutCheck':glyphs[en]]);
        const keys=keybindingLabel('layout_'+mode);
        hint.hidden=!keys;
        hint.textContent=keys.split('+').join(isMac?' ':' + ');
      };
    }
  }
  divider(viewMenu);
  label(viewMenu,'Editor settings','编辑器设置');
  for(const [id,en,cn,defaultOn] of [['editor-breadcrumb','Show breadcrumbs','显示文件路径',false],['editor-tabs','Show editor tabs','显示编辑器标签',true]]){
    const key='desk-show-'+id;
    const enabled=()=>localStorage.getItem(key)===null?defaultOn:localStorage.getItem(key)==='1';
    function apply(){by(id).classList.toggle('menu-visible',enabled())}
    apply();
    const tabs=id==='editor-tabs';
    const row=tabs?setting(prefs,'Open files in tabs','在标签页中打开文件','Open each file in its own tab','每个文件单独打开一个标签页'):setting(prefs,'Breadcrumbs','面包屑导航','See your current location in the project','查看当前文件在项目中的位置');
    const box=create('input','pref-check',row);box.type='checkbox';box.checked=enabled();
    prefs.insertBefore(row,(tabs?preview:by('pref-equation')).closest('.pref-row'));
    if(tabs)preview.disabled=!enabled();
    const change=()=>{localStorage.setItem(key,enabled()?'0':'1');apply();box.checked=enabled();if(tabs){preview.disabled=!enabled();pinPreview(previewTab)}};
    box.onchange=change;
    choice(viewMenu,en,cn,change,enabled);
  }
  divider(viewMenu);
  label(viewMenu,'PDF preview','PDF 预览');
  item(viewMenu,'Presentation mode','演示模式',()=>by('pdf-pane').requestFullscreen().catch(e=>showToast(e.message,'warn')));
  const pdfZoom=submenu(viewMenu,'PDF zoom','PDF 缩放');
  for(const [en,cn,id] of [['Zoom in','放大','in'],['Zoom out','缩小','out'],['Fit to width','适合宽度','fit']])
    item(pdfZoom,en,cn,trigger('btn-pdf-zoom-'+id));
  function fitHeight(){
    const page=container.querySelector('canvas');
    if(!page?.clientHeight)return;
    S.pdfZoom=Math.max(.25,Math.min(5,S.pdfZoom*(container.clientHeight-28)/page.clientHeight));
    updateZoomLabel();renderPDF();
  }
  item(pdfZoom,'Fit to height','适合高度',fitHeight);
  divider(viewMenu);
  item(viewMenu,'Command palette','命令面板',()=>openQuickOpen('>'));
  const history=setupHistory();
  label(history,'History','历史记录');label(layouts,'Layout','布局');
  function setupHistory(){
    const history=button(tools,'clock','Version history','版本历史',openHistory);
    const timeline=create('dialog','version-window',document.body);
    const historyProject=S.projectName;
    const endpoint='/api/projects/'+enc(historyProject)+'/versions';
    const dateFormat=new Intl.DateTimeFormat(currentLang==='zh'?'zh-CN':'en-GB',{year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit'});
    const prettyTime=stamp=>dateFormat.format(stamp*1000);
    const add=(tag,parent,cls,text)=>{
      const el=document.createElement(tag);el.className=cls;
      if(text!==undefined)el.textContent=text;
      parent.append(el);return el;
    };
    function action(parent,cls,en,cn,fn){
      const b=add('button',parent,cls,tr(en,cn)); b.onclick=fn;return b;
    }
    const head=add('header',timeline,'version-head');
    action(head,'back','Back to editor','返回编辑器',()=>timeline.close()).prepend(symbol('left'));
    const titleMenu=action(head,'version-title','','',()=>{
      popup.replaceChildren();
      const download=action(popup,'','Download this version','下载此版本',()=>{popup.hidden=true;downloadVersion(current)});
      download.prepend(symbol('download'));download.disabled=!current;
      const rect=titleMenu.getBoundingClientRect();
      popup.style.right=Math.max(8,innerWidth-rect.right)+'px';popup.style.top=rect.bottom+2+'px';popup.hidden=false;
    });
    const projectName=add('strong',titleMenu,'version-project');
    titleMenu.append(symbol('down'));
    const live=add('span',head,'version-live');live.setAttribute('aria-live','polite');
    const body=add('div',timeline,'version-body');
    const tree=add('nav',body,'version-tree');
    tree.setAttribute('aria-label',tr('Project files at this version','该版本的项目文件'));
    const divider=add('div',body,'version-split');
    const collapse=action(divider,'','‹','‹',()=>{
      tree.hidden=!tree.hidden;collapse.textContent=tree.hidden?'›':'‹';
    });
    collapse.title=tr('Toggle file tree','切换文件树');
    const main=add('main',body,'version-main');
    const listDivider=add('div',body,'version-split');
    const sideHistory=add('aside',body,'version-list');
    function historyResize(handle,pane,right,label) {
      handle.tabIndex=0;
      handle.setAttribute('role','separator');
      handle.setAttribute('aria-orientation','vertical');
      handle.setAttribute('aria-label',label);
      const resize=width=>{
        if(pane.hidden && width<=0)return;
        const available=main.offsetWidth+pane.offsetWidth;
        pane.hidden=false;
        if(!right)collapse.textContent='‹';
        pane.style.width=Math.max(0,Math.min(available,width))+'px';
      };
      dragPane(handle,pane,right,resize);
      handle.onkeydown=e=>{
        if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
        e.preventDefault();
        resize(pane.offsetWidth+(right===(e.key==='ArrowLeft')?16:-16));
      };
    }
    historyResize(divider,tree,false,collapse.title);
    historyResize(listDivider,sideHistory,true,tr('Resize history','调整历史栏宽度'));
    const tabs=add('div',sideHistory,'version-tabs');
    const allTab=action(tabs,'','All history','全部历史',()=>filter(false));
    const labelTab=action(tabs,'','Labels','标签',()=>filter(true));
    const rows=add('div',sideHistory,'version-rows');
    const controls=add('div',main,'version-controls');
    const caption=add('div',controls,'version-caption');
    const stats=add('div',controls,'version-stats');
    const restore=action(controls,'restore','Restore file','恢复文件',restoreVersion);
    restore.hidden=true;
    const warning=add('div',main,'version-warning');
    warning.setAttribute('role','alert');warning.hidden=true;
    const warn=message=>{warning.textContent=message;warning.hidden=!message};
    const preview=add('div',main,'version-preview');
    const popup=add('div',timeline,'version-pop');popup.hidden=true;
    const files={value:''},mode={value:'diff'};
    const expanded=new Set();
    const userLocale=currentLang==='zh'?'zh-CN':'en-GB';
    function dateOf(t){return new Date(t*1000)}
    function shortDate(t){
      const d=dateOf(t),day=d.getDate();
      const suffix=(day>10&&day<14)?'th':({1:'st',2:'nd',3:'rd'}[day%10]||'th');
      const time=d.toLocaleTimeString(currentLang==='zh'?'zh-CN':'en-US',{hour:'numeric',minute:'2-digit',hour12:currentLang!=='zh'}).toLowerCase();
      return tr(day+suffix+' '+d.toLocaleString('en-GB',{month:'long'}),d.toLocaleDateString('zh-CN',{month:'long',day:'numeric'}))+', '+time;
    }
    function dayHeading(t){
      const d=dateOf(t),now=new Date();
      if(d.toDateString()===now.toDateString())return tr('Today','今天');
      now.setDate(now.getDate()-1);
      if(d.toDateString()===now.toDateString())return tr('Yesterday','昨天');
      return d.toLocaleDateString(userLocale,{weekday:'short',day:'numeric',month:'short',year:'2-digit'});
    }
    function drawTree(data){
      const scroll=tree.scrollTop;
      tree.replaceChildren();
      const folders=new Map([['',tree]]);
      for(const path of [...data.paths].sort((a,b)=>Number(!a.includes('/'))-Number(!b.includes('/'))||a.localeCompare(b))){
        const parts=path.split('/'),name=parts.pop();
        let prefix='',parent=tree;
        for(const part of parts){
          prefix+=part+'/';
          if(!folders.has(prefix)){
            const dir=add('details',parent,'vfolder'),key=prefix;
            dir.open=expanded.has(key)||data.path.startsWith(key);
            const title=add('summary',dir,'',part);
            title.prepend(symbol('down'));
            dir.ontoggle=()=>dir.open?expanded.add(key):expanded.delete(key);
            folders.set(key,dir);
          }
          parent=folders.get(prefix);
        }
        const b=action(parent,'vfile','','',()=>{follow=false;showVersion(path)});
        b.title=path;b.prepend(symbol(/\.(png|jpg|jpeg|webp|svg|gif|eps|pdf)$/i.test(path)?'image':'doc'));add('span',b,'',name);
        if(path===data.path){
          b.setAttribute('aria-current','true');
        }
        if(current.id>1&&current.changed.includes(path)){
          const removed=path===data.path&&(data.removed||(!data.asset&&data.text===null));
          add('small',b,removed?'deleted':'',removed?tr('Removed','已删除'):tr('Edited','已编辑'));
        }
      }
      tree.scrollTop=scroll;
    }
    function symbol(key){
      const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
      svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
      const path=document.createElementNS(svg.namespaceURI,'path');
      path.setAttribute('d',key==='versionTag'?'M2 3h10l10 10-9 9L2 11z M7 6a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3':deskUI.paths[key]);
      if(key==='versionTag'){path.setAttribute('fill','currentColor');path.setAttribute('fill-rule','evenodd');path.setAttribute('stroke','none')}
      svg.append(path);return svg;
    }
    // Fill the gaps between unified diff hunks from the selected revision.
    function drawDocument(data){
      preview.replaceChildren();
      const fragment=document.createDocumentFragment();
      if(data.asset){
        stats.textContent=data.path;
        if(!data.removed&&/\.(png|jpe?g|gif|webp)$/i.test(data.path)){
          const img=add('img',preview,'version-asset');
          img.alt=data.path;img.src=endpoint+'/'+current.id+'?asset='+enc(data.path);
        }else add('p',preview,'version-asset',data.removed?tr('Removed','已删除'):tr('Download this version to view this file.','下载此版本即可查看该文件。'));
        return;
      }
      const source=data.text===null?[]:data.text.split(/\r?\n/);
      let cursor=0,lineNo=0,changes=0,first=null;
      function line(text,type=''){
        const el=add('div',fragment,'vline '+type);
        el.dataset.n=type==='removed'?'':++lineNo;
        add('span',el,'',text||'\u200b');
        if(type&&!first)first=el;
        return el;
      }
      function through(n){while(cursor<n&&cursor<source.length)line(source[cursor++])}
      if(mode.value!=='text'&&(current.id!==1||mode.value==='latest')){
        const fromOld=mode.value==='latest';
        let changed=false;
        for(const part of data.diff.slice(2)){
          const hunk=part.match(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/);
          if(hunk){
            const i=fromOld?1:3;
            through(Number(hunk[i])-(hunk[i+1]==='0'?0:1));changed=false;continue;
          }
          const sign=part[0],kind=sign==='+'?'added':sign==='-'?'removed':'';
          if(kind&&!changed)changes++;
          changed=!!kind;
          line(part.slice(1),kind);
          if(sign!==(fromOld?'+':'-'))cursor++;
        }
      }
      through(source.length);
      preview.append(fragment);
      preview.scrollTop=first?Math.max(0,first.offsetTop-110):0;
      stats.replaceChildren();
      if(mode.value!=='text')stats.append(tr(changes+(changes===1?' change in ':' changes in '),changes+' 处更改 · '));
      add('strong',stats,'',data.path.split('/').pop());
    }
    async function downloadVersion(entry){
      const epoch=projectEpoch;
      try{
        const res=await workspaceFetch(endpoint+'/'+entry.id+'?download=1',{cache:'no-store',redirect:'error'});
        if(res.status!==200||res.headers.get('Content-Type')?.split(';')[0]!=='application/zip')throw Error();
        const archive=await res.blob();
        if(epoch!==projectEpoch)return;
        const a=document.createElement('a');a.href=URL.createObjectURL(archive);
        a.download=projectName.textContent+'-v'+entry.id+'.zip';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
      }catch{showToast(tr('Version download failed.','版本下载失败。'),'error')}
    }
    function menuFor(entry,anchor,isLatest){
      popup.replaceChildren();

      function option(en,cn,key,fn){
        const b=action(popup,'',en,cn,()=>{popup.hidden=true;fn()});
        b.prepend(symbol(key));
      }
      if(!viewing&&!['view','review'].includes(team.room()?.access))
        option(entry.label?'Edit label':'Label this version',entry.label?'编辑标签':'标记此版本','versionTag',()=>labelVersion(entry));
      option('Download this version','下载此版本','download',()=>downloadVersion(entry));
      if(!isLatest){
      option('View file without changes','查看文件原文','doc',()=>{follow=false;mode.value='text';if(current?.id===entry.id)showVersion(files.value);else selectVersion(entry)});
      option('Compare with latest','与最新版对比','list',()=>{follow=false;mode.value='latest';if(current?.id===entry.id)showVersion(files.value);else selectVersion(entry)});
      if(current?.id===entry.id&&!restore.disabled)option('Restore file','恢复文件','undo',restoreVersion);
      }
      popup.hidden=false;
      const rect=anchor.getBoundingClientRect();
      popup.style.top=(rect.bottom+popup.offsetHeight>innerHeight?rect.top-popup.offsetHeight:rect.bottom)+'px';
      popup.style.right='16px';popup.querySelector('button').focus();
    }
    timeline.addEventListener('pointerdown',e=>{if(!popup.contains(e.target))popup.hidden=true});
    let restoring=false,refreshing=0,loadingDetail=0,latestId;
    timeline.oncancel=e=>{if(restoring)e.preventDefault();else if(!popup.hidden){e.preventDefault();popup.hidden=true}};
    rows.onscroll=()=>popup.hidden=true;
    let current,detail,labelsOnly=false,limit=80,signature='',refreshId=0,detailId=0,interval,follow=true;
    function clearVersion(){
      restore.hidden=restore.disabled=true;
      detail=null;files.value='';
      tree.replaceChildren();stats.replaceChildren();caption.textContent='';
      preview.textContent=tr('Loading…','加载中…');
    }
    function filter(labels){
      warn('');loadingDetail=0;clearVersion();rows.replaceChildren();live.hidden=true;
      popup.hidden=true;mode.value='diff';labelsOnly=labels;current=null;detail=null;detailId++;restore.disabled=true;follow=true;signature='';limit=80;refreshVersions();
    }
    function selectVersion(entry){
      if(current?.id!==entry.id)clearVersion();
      current=entry;
      for(const b of rows.querySelectorAll('[data-version]'))b.classList.toggle('current',Number(b.dataset.version)===entry.id);
      const path=entry.changed.includes(S.currentFile)?S.currentFile:entry.changed.find(p=>/\.(tex|bib)$/i.test(p))||entry.changed[0];
      showVersion(path);
    }
    async function showVersion(path){
      if(!current)return;
      warn('');
      const ticket=++detailId;
      // The initial snapshot can be empty, e.g. before the first source is added.
      if(!path&&!current.changed.length){
        loadingDetail=0;clearVersion();
        preview.textContent=tr('No files in this version.','此版本没有文件。');
        return;
      }
      restore.hidden=restore.disabled=true;
      if(detail?.path!==path||!detail||detail.mode!==mode.value){
        preview.textContent=tr('Loading…','加载中…');
        stats.replaceChildren();caption.textContent='';
      }
      loadingDetail=ticket;
      detail=null;files.value=path;
      const query=new URLSearchParams({latest:mode.value==='latest'?'1':'0'});
      if(path)query.set('file',path);
      try{
        const data=await api('GET',endpoint+'/'+current.id+'?'+query,null,AbortSignal.timeout(30000));
        if(ticket!==detailId||!timeline.open)return;
        
        detail={...data,mode:mode.value};
        files.value=data.path;
        restore.disabled=data.current||data.text===null||viewing||!!team.room();
        restore.hidden=restore.disabled;
        caption.replaceChildren(tr(mode.value==='latest'?'Comparing ':'Viewing ',mode.value==='latest'?'对比 ':'查看 '));
        add('strong',caption,'',shortDate(current.time).replace(', ',' · ')+(mode.value==='latest'?tr(' → Latest',' → 最新'):''));
        caption.title=prettyTime(current.time);
        drawTree(data);drawDocument(data);
      }catch(e){
        if(ticket!==detailId||!timeline.open)return;
        clearVersion();
        files.value=path;
        preview.textContent=e.message+' ';
        action(preview,'','Retry','重试',()=>showVersion(path));
      }finally{if(loadingDetail===ticket)loadingDetail=0}
    }

    async function restoreVersion(){
      if(restoring||viewing||team.room()||!detail||!current||detail.current||detail.text===null)return;
      const selected=detail,epoch=projectEpoch;
      const valid=()=>epoch===projectEpoch&&S.projectName===historyProject&&!opts.signal.aborted&&timeline.open;
      const {path,text,expected}=selected;
      const normalized=text.replace(/\r\n?/g,'\n');
      if(S.modified.has(path))return warn(tr('Save pending changes first.','请先保存尚未写入的修改。'));
      if(!await everConfirm(tr('Restore this file? The current version will remain in history.','恢复此文件？当前版本仍保留在历史中。')+'\n'+path+'\n'+prettyTime(current.time),tr('Restore file','恢复文件'),{signal:opts.signal}))return;
      if(!valid()||team.room()||viewing)return;
      if(selected!==detail||S.modified.has(path)){
        warn(tr('The preview changed. Review it before restoring.','预览已更改，请核对后再恢复。'));
        return;
      }
      // A poll started before confirmation cannot replace this preview mid-write.
      ++refreshId;refreshing=0;
      restoring=true;timeline.inert=true;restore.disabled=true;warn('');
      const url='/api/projects/'+enc(historyProject)+'/files/'+enc(path);
      let restored=false;
      const refreshWarning=()=>showToast(tr('File restored on the server. Reload to refresh the editor.','服务器已恢复文件，请刷新页面以更新编辑器。'),'error');
      try{
        try{
          const receipt=await api('PUT',url,{content:text,history_expected:expected},AbortSignal.timeout(30000));
          if(!receipt?.saved)throw Error(tr('Missing restore receipt.','未收到恢复回执。'));
        }catch(err){
          if(!valid()||err.status>=400&&err.status<500)throw err;
          // A dropped response is ambiguous. Read the file without replaying the PUT.
          const response=await workspaceFetch(url,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)}).catch(()=>null);
          const disk=response?.ok?await response.json().catch(()=>null):null;
          if(disk?.path!==path||disk.content!==normalized)throw err;
        }
        restored=true;
        if(!valid())return;
        // Tree availability is independent of the restored document. Always
        // attempt to refresh the editor, even if the listing endpoint is down.
        const treeUpdated=refreshFiles().then(()=>true,()=>false);
        // Do not reuse a tree click's in-flight read from before the restore.
        pendingReads.delete(path);
        if(!S.modified.has(path)){
          if(S.editors.has(path)){switchTab(path);await reloadCurrentFile()}
          else {
            const priorPath=S.activeTab,priorEntry=S.editors.get(priorPath);
            await openFile(path);
            const opened=S.editors.get(path);
            if(opened&&priorEntry&&priorEntry===S.editors.get(priorPath)&&S.activeTab===path){
              priorEntry.restoreIdentity??=Symbol();
              opened.restoreReturn={path:priorPath,id:priorEntry.restoreIdentity};
            }
          }
        }
        if(!valid())return;
        timeline.close();
        if(S.editors.get(path)?.view.state.doc.toString()!==normalized)return refreshWarning();
        if(S.autoCompile)scheduleBuild();
        showToast(tr('File restored','已恢复文件'),'success');
        treeUpdated.then(ok=>{
          if(!ok&&epoch===projectEpoch)showToast(tr('File list could not be refreshed.','文件列表刷新失败。'),'warn');
        });
      }catch(e){
        if(!valid())return;
        if(restored){timeline.close();refreshWarning()}
        else{
          warn(e.message);
          // Keep a failed restore retryable, with the original server precondition.
          if(selected===detail)restore.disabled=viewing||!!team.room();
          refreshVersions();
        }
      }finally{timeline.inert=false;restoring=false}
    }
    function labelVersion(entry){
      const {d,body,error}=team.dialog(entry.label?tr('Edit label','编辑标签'):tr('Label this version','标记此版本'));
      const form=add('form',body,'version-label-form');
      const label=add('label',form,'',tr('Version label','版本标签'));
      const input=add('input',label,'');input.value=entry.label;input.maxLength=100;
      const bar=add('div',form,'team-line');
      const cancel=action(bar,'','Cancel','取消',()=>d.close());cancel.type='button';
      const submit=add('button',bar,'positive',tr('Save','保存'));submit.type='submit';
      const close=d.querySelector('.team-bar button');
      let saving=false,conflict=false;
      d.oncancel=e=>{if(saving)e.preventDefault()};
      input.oninput=()=>{
        submit.disabled=saving||conflict||input.value.trim()===entry.label;
        submit.textContent=saving?tr('Saving…','保存中…'):input.value.trim()?tr('Save','保存'):entry.label?tr('Remove label','移除标签'):tr('Save','保存');
      };
      input.oninput();input.focus();input.select();
      form.onsubmit=async e=>{
        e.preventDefault();
        if(submit.disabled||!d.open)return;
        if(opts.signal.aborted||!timeline.open||historyProject!==S.projectName||viewing||['view','review'].includes(team.room()?.access))return d.close();
        saving=input.readOnly=cancel.disabled=close.disabled=true;
        input.oninput();error.textContent='';
        try{
          await api('PUT',endpoint+'/'+entry.id,{label:input.value.trim(),expected_label:entry.label},AbortSignal.timeout(30000));
          d.close();signature='';refreshVersions();
        }catch(err){
          conflict=err.status===409;
          if(conflict){
            signature='';refreshVersions();
            error.textContent=tr('This label changed elsewhere. Copy your draft and reopen the label to review the latest version.','标签已在别处更改。请复制草稿并重新打开标签，核对最新内容。');
          }else error.textContent=err.message;
        }finally{
          saving=input.readOnly=cancel.disabled=close.disabled=false;
          input.oninput();
        }
      };
    }
    async function refreshVersions(){
      if(!timeline.open)return;
      const ticket=++refreshId;
      refreshing=ticket;
      allTab.setAttribute('aria-pressed',String(!labelsOnly));
      labelTab.setAttribute('aria-pressed',String(labelsOnly));
      try{
        const data=await api('GET',endpoint+'?limit='+limit+'&labels='+Number(labelsOnly),null,AbortSignal.timeout(30000));
        if(ticket!==refreshId||!timeline.open)return;
        live.textContent=S.modified.size?tr('Unsaved changes','有未保存的修改'):tr('Last saved ','最近保存于 ')+prettyTime(data.latest[1]);
        live.hidden=!S.modified.size;
        const next=JSON.stringify(data);
        if(signature===next)return;
        signature=next;
        const sameLatest=latestId===data.latest[0];
        latestId=data.latest[0];
        popup.hidden=true;const scroll=rows.scrollTop;
        rows.replaceChildren();
        if(!data.versions.length){
          detail=null;current=null;detailId++;restore.disabled=true;restore.hidden=true;tree.replaceChildren();stats.replaceChildren();caption.textContent='';
          preview.textContent=tr('No labeled versions yet.','还没有添加标签的版本。');return;
        }
        let day='';
        for(const entry of data.versions){
          const isLatest=entry.id===data.latest[0];
          const heading=labelsOnly&&isLatest?'':dayHeading(entry.time);
          if(day!==heading){day=heading;add('div',rows,'version-day',day)}
          const card=add('div',rows,'version-row');card.dataset.version=entry.id;
          const b=action(card,'version-time','','',()=>{follow=false;mode.value='diff';selectVersion(entry)});
          if(labelsOnly&&isLatest){
            card.classList.add('version-current');
            add('span',b,'current-badge',tr('Current state','当前状态')).prepend(symbol('versionTag'));
            if(entry.label)add('span',b,'tag',entry.label);
          }else{
          const stamp=add('strong',b,'',shortDate(entry.time));stamp.title=prettyTime(entry.time);
          if(entry.label)add('span',b,'tag',entry.label);
          add('span',b,'vmuted',entry.id===1?tr('Initial version','初始版本'):tr('Edited','已编辑'));
          add('span',b,'vpaths',entry.id===1?tr(entry.changed.length+' files',entry.changed.length+' 个文件'):entry.changed.join(', '));
          if(!team.room())add('span',b,'vauthor',tr('You','你'));
          const compare=action(card,'version-compare','☷','☷',()=>{follow=false;mode.value='latest';if(current?.id===entry.id)showVersion(files.value);else selectVersion(entry)});
          compare.title=tr('Compare with latest','与最新版对比');compare.setAttribute('aria-label',compare.title);
          }
          const tag=action(card,'version-tag','⋮','⋮',()=>menuFor(entry,tag,isLatest));
          tag.title=tr('More actions','更多操作');tag.setAttribute('aria-label',tag.title);
        }
        if(data.more)action(rows,'load-older','Load older versions','加载更早版本',()=>{limit+=80;refreshVersions()});
        // A label edit only changes the sidebar. Keep the preview and reading position.
        const keep=(!follow||sameLatest)&&data.versions.find(v=>v.id===current?.id);
        if(keep){
          current=keep;rows.querySelector('[data-version="'+keep.id+'"]').classList.add('current');
          if(!sameLatest||(!detail&&!loadingDetail))showVersion(files.value);
          rows.scrollTop=scroll;
        }else{follow=true;selectVersion(data.versions[0]);rows.scrollTop=0}
      }catch(e){
        if(ticket===refreshId&&timeline.open){
          live.hidden=false;live.textContent=e.message;
          if(!signature&&!current){
            preview.replaceChildren();
            action(preview,'','Retry','重试',refreshVersions);
          }
        }
      }
      finally{if(refreshing===ticket)refreshing=0}
    }
    async function openHistory(){
      if(timeline.open||opts.signal.aborted||S.projectName!==historyProject)return;
      const epoch=projectEpoch;
      if(team.room()?.access!=='view'&&S.modified.size){
        try{await saveDirtyTabs(false)}catch(e){showToast(e.message,'error');return}
      }
      if(timeline.open||opts.signal.aborted||epoch!==projectEpoch)return;
      projectName.textContent=projectTitle.textContent;popup.hidden=true;
      timeline.showModal();timeline.setAttribute('aria-label',tr('Version history','版本历史'));
      clearInterval(interval);
      mode.value='diff';filter(false);
      interval=setInterval(()=>{if(!refreshing&&!loadingDetail&&!restoring&&!document.hidden)refreshVersions()},2000);
    }
    function stopHistory(){clearInterval(interval);loadingDetail=refreshing=0;detailId++;refreshId++}
    timeline.onclose=()=>{if(!timeline.open)stopHistory()};
    timeline.onkeydown=e=>e.stopPropagation();
    opts.signal.addEventListener('abort',stopHistory);
    return history;
  }
  const share=button(tools,'share','Share','分享',()=>{
    if(accountRoot.workspace)return team.share();
    const url=new URL(location.href);
    url.search='';url.hash='';
    showModal(tr('Share project','分享项目'),'<p class="share-note"></p><input id="project-address" type="text" readonly>',[
      {label:tr('Close','关闭'),action:closeModal},
      {label:tr('Copy link','复制链接'),primary:true,action:async()=>{
        try{await navigator.clipboard.writeText(url.href);closeModal();showToast(tr('Link copied','已复制链接'),'success')}
        catch{by('project-address').select()}
      }}
    ]);
    by('project-address').value=url.href;
    by('modal-body').querySelector('.share-note').textContent=tr('Only people with access to this local server can open this link. It does not grant access.','链接仅限可以访问此本地服务的用户打开，不授予访问权限。');
  });
  label(share,'Share','分享');
  const online=create('span','team-presence',tools);
  const people=create('span','team-people',tools);
  people.hidden=true;
  tools.append(save,people,history,layouts,online,share);
  const githubAllowed=()=>!!accountRoot.workspace&&!!S.projectName&&!viewing&&(!team.room()||team.room().access==='owner')&&!team.tracks.enabled();
  const uploadGithub=()=>githubUpload({team,S,tr,saveDirtyTabs,githubAllowed});
  const cloud=menu(save,'right');
  item(cloud,'Save changes','保存更改',saveAllChanges);
  const publish=item(cloud,'Upload to GitHub…','上传到 GitHub…',uploadGithub);
  publish.refresh=()=>publish.hidden=!githubAllowed();
  save.setAttribute('aria-label',tr('Save and upload','保存与上传'));
  function refreshCloud(){
    save.dataset.dirty=String(!!S.modified.size);
    save.title=(S.modified.size?tr('Save changes','保存更改'):tr('All changes saved','所有更改已保存'))+(githubAllowed()?tr(' · Upload to GitHub',' · 上传到 GitHub'):'');
  }
  const dirtyObserver=new MutationObserver(refreshCloud);
  dirtyObserver.observe(by('editor-tabs'),{childList:true});refreshCloud();
  opts.signal.addEventListener('abort',()=>dirtyObserver.disconnect());
  const group=create('div','desk-group',pdf);
  group.id='desk-compile';
  move(by('btn-compile'),group);
  const arrow=button(group,'down','Compilation settings','编译选项');
  const compileMenu=menu(arrow);
  label(compileMenu,'Auto compile','自动编译');
  for(const [en,cn,on] of [['On','开启',true],['Off','关闭',false]])
    choice(compileMenu,en,cn,()=>{if(S.autoCompile!==on)by('auto-compile-toggle').click();if(!on)clearTimeout(S.autoCompileTimer)},()=>!!S.autoCompile===on);
  compileMenu.classList.add('compile-options');
  function options(key,en,cn,pairs){
    divider(compileMenu);label(compileMenu,en,cn);
    for(const [value,name,zh] of pairs){
      choice(compileMenu,name,zh,()=>{
        if(compileOption(key)===value)return;
        localStorage.setItem(optionKey(key),value?'1':'0');
        if(key==='draft')compile();
      },()=>compileOption(key)===value,()=>S.compiling||S.useDocker);
    }
  }
  options('draft','Compile mode','编译模式',[[false,'Normal','正常'],[true,'Fast [draft]','快速 [草稿]']]);
  options('validate','Syntax checks','语法检查',[[true,'Stop on validation error','语法检查失败时停止'],[false,'Ignore validation errors','忽略语法检查错误']]);
  options('halt','Compile error handling','编译错误处理',[[true,'Stop on first error','遇到首个错误时停止'],[false,'Try to compile despite errors','遇到错误时继续编译']]);
  divider(compileMenu);
  const rebuild=item(compileMenu,'Recompile from scratch','从头重新编译',()=>{if(!S.compiling)compile(true)});
  rebuild.refresh=()=>rebuild.disabled=S.compiling||S.useDocker;
  const stop=item(compileMenu,'Stop compile','停止编译',()=>{if(S.compiling)compile()});
  stop.refresh=()=>{stop.hidden=!S.compiling;rebuild.hidden=S.compiling};
  item(compileMenu,'Compiler settings','编译器设置',compilerSettings);
  const viewerRefresh=button(pdf,'viewer-refresh','Recompile','重新编译');
  label(viewerRefresh,'Recompile','重新编译');
  let readerUrl;
  let viewerIssues=[];
  viewerBuild=readerBuild({button:viewerRefresh,t:tr,settings:compilerSettings,active:viewerAccess,
    signal:opts.signal,notice:showToast,scope:S.projectName,
    jump:openFileAtLine,onLog:lines=>{
      viewerIssues=messages(lines,S.mainFile,S.files);
      if(viewerAccess())updateWarnings(viewerIssues);
      return viewerIssues;
    },
    request:params=>workspaceFetch('/api/projects/'+enc(S.projectName)+'/reader-build',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(params),signal:opts.signal}),
    display:async blob=>{
      const load=pdfLoadId;
      const readerBytes=await blob.arrayBuffer();
      if(opts.signal.aborted || !viewerAccess() || load!==pdfLoadId)return false;
      const url=URL.createObjectURL(blob);
      await loadPDF(url,{preserveZoom:true,readerBytes});
      if(opts.signal.aborted || S.pdfUrl!==url){
        URL.revokeObjectURL(url);
        return false;
      }
      const old=readerUrl;
      readerUrl=url;
      if(old)URL.revokeObjectURL(old);
    }});
  if(viewerAccess())viewerBuild.restore();
  let readerActive=viewerAccess();
  document.addEventListener('track-access',()=>{
    if(readerActive===viewerAccess())return;
    readerActive=viewerAccess();
    viewerBuild?.restore();
  },opts);
  opts.signal.addEventListener('abort',()=>{if(readerUrl)URL.revokeObjectURL(readerUrl);viewerBuild=null},{once:true});
  const log=button(pdf,'log','Compilation log','编译日志',toggleLog);
  const count=create('span','issue-count',log);
  const logPanel=move(by('log-panel'),by('pdf-pane'));
  const filters=create('div','log-filters',logPanel);
  const issues=create('div','log-issues',logPanel);
  const footLog=create('div','log-actions',logPanel);
  const raw=by('log-content');
  const filterButtons=[];
  let selected='all';
  for(const [kind,en,cn] of [['all','All logs','全部'],['error','Errors','错误'],['warning','Warnings','警告'],['info','Info','信息']]){
    const b=button(filters,'filter',en,cn,()=>{selected=kind;issues.scrollTop=0;showIssues()});
    label(b,en,cn);
    filterButtons.push([kind,b,create('span','total',b)]);
  }
  const back=button(pdf,'back-pdf','Back to PDF','返回 PDF',toggleLog);
  label(back,'Back to PDF','返回 PDF');
  let clearing=false,outputGeneration=0,outputRequest=0,outputScope=new AbortController();
  function invalidateOutputs(){
    outputRequest++;
    outputScope.abort();
    outputScope=new AbortController();
    if(!outputs.hidden)close();
  }
  const clean=button(footLog,'clean-output','Clear cached files','清理缓存文件',async()=>{
    if(clearing||S.compiling||!S.projectName)return;
    const project=S.projectName;
    const before=outputGeneration;
    clearing=clean.disabled=other.disabled=true;
    invalidateOutputs();
    close();
    try{
      await api('POST','/api/projects/'+enc(project)+'/clean-cache');
      if(opts.signal.aborted||project!==S.projectName)return;
      // Keep the displayed compilation report independent of generated files.
      if(before===outputGeneration){
        if(!outputs.hidden)close();
        other.hidden=true;
      }
      await refreshFiles();
    }catch(err){showToast(err.message,'error')}
    finally{clearing=false;clean.disabled=other.disabled=!!S.compiling}
  });
  label(clean,'Clear cached files','清理缓存文件');
  async function clearBuild(){
    if(!S.compiling&&await everConfirm(tr('Delete generated files throughout this project, including other build directories?','清理整个项目（包括其他构建目录）中的编译中间文件？'),(currentLang==='zh'?'清理文件':'Clear files'),{danger:true}))doClean();
  }
  const other=button(footLog,'other-output','Other logs and files','其他日志和文件');
  label(other,'Other logs and files','其他日志和文件');
  const outputs=menu(other,'right');outputs.classList.add('project-options','output-menu');
  document.addEventListener('compile-output-ready',()=>{
    outputGeneration++;
    other.hidden=false;
  },opts);
  document.addEventListener('compile-state',()=>{
    clean.disabled=other.disabled=clearing||!!S.compiling;
    if(S.compiling)invalidateOutputs();
  },opts);
  document.addEventListener('preview-change',invalidateOutputs,opts);
  const openOutputs=other.onclick;
  other.onclick=async()=>{
    const ticket=++outputRequest;
    if(!outputs.hidden)return close();
    if(clearing||S.compiling)return;
    const project=S.projectName;
    const signal=AbortSignal.any([opts.signal,outputScope.signal]);
    const current=()=>!signal.aborted&&ticket===outputRequest&&S.projectName===project&&!outputs.hidden;
    outputs.replaceChildren(tr('Loading…','加载中…'));
    openOutputs();
    try{
      const tree=await api('GET','/api/projects/'+enc(project)+'/files',null,signal);
      if(!current())return;
      fillOutputs(outputs,artifacts(tree,S.pdfUrl,S.mainFile),project,tr,showToast,signal);
      outputs.style.top=Math.max(4,other.getBoundingClientRect().top-outputs.offsetHeight-3)+'px';
    }catch{if(current())outputs.replaceChildren(tr('Unable to load output files','无法加载输出文件'))}
  };
  const full=create('details','issue raw-output',logPanel);
  label(create('summary','',full),'Raw logs','原始日志');
  const rawActions=create('section','raw-actions',full);
  move(by('btn-log-copy'),rawActions);
  move(raw,full);
  const saveLog=button(rawActions,'download','Download log','下载日志',()=>{
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([[...raw.children].map(x=>x.rawLog??x.textContent).join('\n')],{type:'text/plain'}));
    a.download='compile.log';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
  });
  label(saveLog,'Download log','下载日志');
  let cachedLog=null;
  function showIssues(){
    const open=logPanel.classList.contains('open');
    log.setAttribute('aria-pressed',String(open));
    if(cachedLog&&(raw.childElementCount||cachedLog.url!==S.pdfUrl))cachedLog=null;
    const lines=cachedLog?.lines||Array.from(raw.children,l=>l.textContent);
    const found=messages(lines,S.mainFile,S.files);
    updateWarnings(viewerAccess()?viewerIssues:found);
    const totals={all:found.length,error:0,warning:0,info:0};
    for(const {kind} of found)totals[kind]++;
    const badge=n=>n>99?'99+':String(n);
    // The toolbar shows the exact highest-priority issue count. Only tabs cap at 99+.
    const problems=totals.error||totals.warning;
    log.querySelector('path').setAttribute('d',problems?'M5 3h10l4 4v14H5z M9 16h6v1.5H9z':deskUI.paths.log);
    count.hidden=!problems;
    count.textContent=problems?String(problems):'';
    count.classList.toggle('red',!!totals.error);
    if(!open){if(!outputs.hidden)close();return}
    if(cachedLog){
      const frag=document.createDocumentFragment();
      for(const line of lines){
        const div=document.createElement('div');div.className='log-line';
        div.rawLog=line;div.innerHTML=buildLogLineHTML(line);frag.append(div);
      }
      cachedLog=null;
      raw.append(frag);
    }
    clean.hidden=['view','review'].includes(team.room()?.access);
    clean.disabled=other.disabled=clearing||!!S.compiling;
    for(const [kind,b,n] of filterButtons){
      b.setAttribute('aria-pressed',String(selected===kind));n.textContent=badge(totals[kind]);n.title=String(totals[kind]);
    }
    const ask=accountRoot.workspace?text=>{
      switchSidebarTab('assistant');
      modelAssistant(team,S,tr,tr('Explain this LaTeX diagnostic and suggest a fix','请解释这条 LaTeX 编译消息并给出修复建议')+'\n'+text);
    }:null;
    renderMessages(issues,found.filter(m=>selected==='all'||selected===m.kind),lines,
      {tr,jump:openFileAtLine,ask,buildLogLineHTML,compiling:S.compiling});
    issues.append(full);
  }
  issues.onclick=e=>{
    if(raw.contains(e.target))return;
    const target=e.target.closest('.log-link');
    if(target)openFileAtLine(target.dataset.file,Number(target.dataset.line));
  };
  let refresh;
  let loading;
  async function restoreLastLog(){
    const url=S.pdfUrl,project=S.projectName;
    if(viewerAccess()||!project||loading===url||cachedLog?.url===url||raw.childElementCount||S.compiling)return;
    loading=url;
    try{
      const reports=await readBuildReports(project,url,S.mainFile,opts.signal);
      if(!reports.some(Boolean)||project!==S.projectName||S.compiling||raw.childElementCount||url!==S.pdfUrl||opts.signal.aborted)return;
      other.hidden=!artifacts(S.fileTree,url||'',S.mainFile).some(([name])=>!['output.log','output.blg','output.synctex.gz'].includes(name));
      cachedLog={url,lines:reports.filter(Boolean).join('\n').split('\n')};
      showIssues();
    }catch{}finally{if(loading===url)loading=undefined}
  }
  document.addEventListener('preview-change',()=>{
    if(!S.pdfUrl){cachedLog=null;showIssues()}
    else if(S.pdfPreview==='pdf')restoreLastLog();
  },opts);
  document.addEventListener('compile-state',()=>{
    if(!S.compiling){showIssues();restoreLastLog()}
  },opts);
  document.addEventListener('project-report',restoreLastLog,opts);
  restoreLastLog();
  const changes=new MutationObserver(records=>{
    if(records.some(r=>r.type==='attributes'))restoreLastLog();
    if(!raw.childElementCount)selected='all';
    clearTimeout(refresh);
    refresh=setTimeout(showIssues,records.some(r=>r.type==='attributes')?0:100);
  });
  changes.observe(raw,{childList:true});changes.observe(by('log-status'),{childList:true});
  changes.observe(logPanel,{attributes:true,attributeFilter:['class']});
  opts.signal.addEventListener('abort',()=>{changes.disconnect();clearTimeout(refresh);raw.hidden=false});
  showIssues();
  const download=button(pdf,'download','Download displayed PDF','下载当前预览的 PDF',async()=>{
    const doc=S.pdfDoc,url=S.pdfUrl,epoch=projectEpoch;
    if(!doc||!url||S.pdfPreview!=='pdf')return showToast(t('no_pdf'),'warn');
    download.disabled=true;
    try{
      const link=document.createElement('a');
      const file=url.startsWith('blob:')?S.mainFile.split('/').pop().replace(/\.tex$/i,'.pdf'):decodeURIComponent(url.split('/').pop());
      link.download=file.replace(/\.pdf$/i,syncMode()?'-body.pdf':'.pdf');
      if(previewVariant().startsWith('draft'))link.download=link.download.replace(/\.pdf$/i,'-draft.pdf');
      // The server path can already contain a collaborator's next build.
      const blob=await displayedPdfBlob(doc);
      if(opts.signal.aborted||epoch!==projectEpoch)return;
      link.href=URL.createObjectURL(blob);
      link.click();
      setTimeout(()=>URL.revokeObjectURL(link.href),30000);
    }catch{
      if(!opts.signal.aborted&&epoch===projectEpoch)showToast(tr('PDF download failed. Please retry.','PDF 下载失败，请重试。'),'error');
    }finally{download.disabled=false}
  });
  pdf.prepend(viewerRefresh.parentElement,log,download);
  updatePreviewBusy();
  placeCompile();
  const pageNav=by('pdf-page-nav');
  by('btn-pdf-prev').after(by('btn-pdf-next'));
  const colorMode=button(pageNav,'pdf-colors','Invert PDF colors in dark mode','深色模式下反转 PDF 颜色',()=>by('pref-invert').click());
  colorMode.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M12 2Q3.5 10 3.5 14a8.5 8.5 0 1 0 17 0Q20.5 10 12 2ZM12 5v15a6 6 0 0 1-6-6q0-3 6-9Z"/></svg>';
  pageNav.prepend(colorMode);
  const syncColors=()=>colorMode.setAttribute('aria-pressed',String(by('pref-invert').checked));
  by('pref-invert').addEventListener('change',syncColors,opts);syncColors();
  const zoom=button(pdf,'down','Zoom','缩放');
  move(by('pdf-zoom-level'),zoom);
  const extras=menu(zoom,'right');
  extras.classList.add('zoom-choices');
  for (const k of ['zoom-fit','zoom-comfort','hd','refresh','search']) move(by('btn-pdf-'+k),hidden);
  const custom=create('input','zoom-custom',extras);
  custom.setAttribute('aria-label','Zoom percentage');
  custom.inputMode='decimal';
  zoom.addEventListener('click',()=>{
    custom.value=Math.round(S.pdfZoom*100)+'%';
    if(!extras.hidden){custom.focus();custom.select()}
  });
  function zoomTo(value){
    const n=Number(value);
    if(!Number.isFinite(n)||n<25||n>400){
      custom.setCustomValidity(tr('Enter 25% to 400%.','请输入 25% 到 400%。'));custom.reportValidity();return;
    }
    close();S.pdfZoom=n/100;updateZoomLabel();renderPDF();container.focus({preventScroll:true});
  }
  custom.oninput=()=>custom.setCustomValidity('');
  custom.onkeydown=e=>{
    if(e.key==='Enter'){e.preventDefault();zoomTo(custom.value.replace('%','').trim())}
  };
  divider(extras);
  item(extras,'Zoom in','放大',trigger('btn-pdf-zoom-in'),MOD+' +');
  item(extras,'Zoom out','缩小',trigger('btn-pdf-zoom-out'),MOD+' −');
  item(extras,'Fit to width','适合宽度',()=>zoomTo(100),MOD+' 0');
  const heightEntry=item(extras,'Fit to height','适合高度',fitHeight,MOD+' 9');
  heightEntry.id='fit-pdf-height';
  divider(extras);
  item(extras,'Presentation mode','演示模式',()=>by('pdf-pane').requestFullscreen().catch(e=>showToast(e.message,'warn')));
  divider(extras);label(extras,'Zoom to','缩放至');
  for(const pct of [50,75,100,150,200,400])item(extras,pct+'%',pct+'%',()=>zoomTo(pct));
  item(pdfZoom,'Search PDF','搜索 PDF',trigger('btn-pdf-search'),MOD+' F');
  item(pdfZoom,'Refresh PDF','刷新 PDF',trigger('btn-pdf-refresh'));
  choice(pdfZoom,'High resolution','高清渲染',trigger('btn-pdf-hd'),()=>S.pdfRenderHD);
  item(pdfZoom,'Comfortable width','舒适宽度',trigger('btn-pdf-zoom-comfort'));
  const side=by('sidebar');
  // Reveal the selected document once, without changing the user's folder choices.
  const reveal=()=>requestAnimationFrame(()=>{
    if(opts.signal.aborted)return;
    const node=by('file-tree').querySelector('.file-item.active');
    if(node?.offsetHeight)node.scrollIntoView({block:'nearest'});
  });
  reveal();
  const rail=move(side.querySelector('.sidebar-tabs'),side.parentElement);
  side.before(rail);
  function collaborationTab(id,cls,en,zh,path,open){
    deskUI.paths[cls]=path;
    const tab=button(rail,cls,en,zh,()=>{
      switchSidebarTab(id);
      open();
    });
    tab.classList.add('sidebar-tab');
    tab.dataset.tab=id;
    tab.setAttribute('role','tab');
    tab.setAttribute('aria-selected','false');
    tab.setAttribute('aria-controls','sidebar-team');
    return tab;
  }
  const extensionsAllowed=()=>!!accountRoot.workspace&&!viewing&&!['view','review'].includes(team.room()?.access);
  const shortcuts=catalog.map(({id,name})=>collaborationTab(id,'rail-'+id,name,name,
    id==='codex'?'M4 6l6 6-6 6M13 18h8':'M12 2v20M2 12h20M5 5l14 14M5 19L19 5M8 3l8 18M3 16l18-8',
    ()=>{
      integrations.onclick();
      const button=document.querySelector('.code-extension.'+id+' .code-open');
      if(button)button.click();
    }));
  let availableGroup={},statusRequest=0;
  async function refreshGroup(){
    const ticket=++statusRequest;
    if(!accountRoot.workspace)return;
    const result=await sharedProviders().catch(()=>({}));
    if(ticket!==statusRequest||opts.signal.aborted)return;
    availableGroup=result;
    refreshExtensions();
  }
  function refreshExtensions(){
    for(const tab of shortcuts)tab.hidden=!extensionsAllowed()||!availableGroup[tab.dataset.tab]?.enabled&&window.localStorage.getItem(extensionKey(tab.dataset.tab))===null;
  }
  refreshExtensions();
  refreshGroup();
  window.addEventListener('focus',refreshGroup,opts);
  window.addEventListener('storage',refreshExtensions,opts);
  const integrations=collaborationTab('integrations','rail-integrations','Integrations','集成',
    'M9 4H5a2 2 0 0 0-2 2v15h18V6a2 2 0 0 0-2-2h-4 M9 4a3 3 0 1 1 6 0H9Z M9 10l-3 3 3 3 M15 10l3 3-3 3',()=>{
    const {body,error,d}=team.panel(tr('Integrations','集成'),'connections');
    function integration(name,mark,detail,run){
      const row=team.action(body,'',run,'integration-row');
      const logo=team.make(row,'span','','integration-icon '+mark);logo.setAttribute('aria-hidden','true');
      const paths={
        bib:'<path fill="none" stroke="#185939" stroke-width="2" stroke-linejoin="round" d="M6 3H19L26 10V29H6ZM19 3V10H26M11 18L16 13L21 18M16 13V24"/>',
        git:'<rect x="4.5" y="4.5" width="23" height="23" rx="2" fill="#f4412b" transform="rotate(45 16 16)"/><path stroke="white" stroke-width="2" fill="none" d="M9 5L22 18M15 11V23"/><g fill="white"><circle cx="15" cy="11" r="2.5"/><circle cx="15" cy="23" r="2.5"/><circle cx="22" cy="18" r="2.5"/></g>',
        archive:'<path fill="none" stroke="#385983" stroke-width="2.4" stroke-linejoin="round" d="M3 6H13L16 9H29V26H3ZM16 12V22M11 17L16 22L21 17"/>'
      };
      if(paths[mark])logo.innerHTML='<svg width="32" height="32" viewBox="0 0 32 32">'+paths[mark]+'</svg>';
      const copy=team.make(row,'span');
      team.make(copy,'span',name);team.make(copy,'small',detail);
      return row;
    }
    codeExtensions({team,S,tr,body,openFile,saveCurrentFile,canEdit:()=>!viewing,openFileAtLine,refreshFiles,back:()=>{refreshExtensions();integrations.onclick()},allowed:extensionsAllowed,
      activate:id=>{refreshExtensions();switchSidebarTab(id)}});
    if(githubAllowed())integration('GitHub','git',tr('Upload project files to a private repository.','将项目上传到私有仓库。'),uploadGithub);
    if(!team.room()&&S.gitEnabled)integration('Git','git',tr('Manage project changes with Git.','通过 Git 管理项目更改。'),()=>switchSidebarTab('git'));
    if(!['view','review'].includes(team.room()?.access)){
      const upload=team.make(body,'input');upload.type='file';upload.accept='.bib';upload.hidden=true;
      const launch=integration(tr('Import .bib file','导入 .bib 文件'),'bib',
        tr('Add a BibTeX file to this project.','将 BibTeX 文件添加到本项目。'),()=>upload.click());
      upload.onchange=async()=>{
        const project=S.projectName,file=upload.files[0];if(!file)return;
        launch.disabled=true;error.textContent='';
        try{
          if(!/^[^./\\][^/\\]*\.bib$/i.test(file.name)||file.size>2000000)throw Error(tr('Choose a .bib file up to 2 MB.','请选择不超过 2 MB 的 .bib 文件。'));
          const content=await file.text();
          if(!d.isConnected||project!==S.projectName)return;
          if(!importRecords(content,file.name).length)throw Error(tr('Choose a file with complete BibTeX records.','请选择含有完整 BibTeX 条目的文件。'));
          await refreshFiles();
          if(!d.isConnected||project!==S.projectName)return;
          if(S.files.includes(file.name))throw Error(tr('A file with this name already exists.','已存在同名文件。'));
          await createBibliography(file.name,content);
          if(!d.isConnected||project!==S.projectName)return;
          await refreshFiles();if(!d.isConnected||project!==S.projectName)return;
          await fetchProjectSymbols();if(d.isConnected&&project===S.projectName)library.click();
        }catch(e){error.textContent=e.message}finally{upload.value='';launch.disabled=false}
      };
    }
    integration('Crossref','crossref-mark',tr('Search for publications.','搜索出版物。'),()=>{
      library.click();document.querySelector('.ref-tabs button:last-child')?.click();
    });
    integration(tr('Project files','项目文件'),'archive',tr('Download source (.zip)','下载源码包'),zip);
  });
  const comment=collaborationTab('review','team-comments','Review','审阅',
    'M4 3h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6l-4 3V5a2 2 0 0 1 2-2Z M7 14v-2.5L13 5.5 15.5 8l-6 6H7Z M12 14h5',team.comments);
  const chat=collaborationTab('chat','team-chat-btn','Collaborator chat','协作者聊天',
    'M2 16V4a1 1 0 0 1 1-1h13a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H5Z M7 17h11l4 4V8',team.chat);
  team.toolbar(online,chat,comment,people);
  opts.signal.addEventListener('abort',team.closePanel);
  const railBottom=create('div','rail-bottom',rail);
  const library=collaborationTab('references','rail-library','References','参考文献',
    'M6 2h14v20H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Z M4 20a2 2 0 0 1 2-2h14 M11 2v8l2-1.5 2 1.5V2',()=>referencesPanel({
      team,S,tr,api,enc,createBibliography,openFile,openFileAtLine,saveCurrentFile,refreshFiles,fetchProjectSymbols,
      main:localStorage.getItem(optionKey('bibliography')),canEdit:()=>!viewing&&!['view','review'].includes(team.room()?.access),
      importFile:()=>{integrations.click();document.querySelector('.connections input[type=file]')?.click()},toast:showToast
    }));
  item(insertMenu,'Project images','项目图片',()=>pick('Project images','项目图片',
    S.files.filter(path=>/\.(png|jpg|jpeg|pdf|webp|svg)$/i.test(path)&&!path.startsWith('build/')&&path!==S.mainFile?.replace(/\.tex$/i,'.pdf')).map(path=>[path,path]),openFile));
  configureEdits({team,S,tr,api,enc,openFile,saveCurrentFile,canEdit:()=>!viewing&&!['view','review'].includes(team.room()?.access)});
  const assistant=collaborationTab('assistant','rail-assistant','AI Assistant','AI 助手',
    'M9 7 Q10 14 17 15 Q10 16 9 23 Q8 16 1 15 Q8 14 9 7Z M18 1 Q18.6 5.4 23 6 Q18.6 6.6 18 11 Q17.4 6.6 13 6 Q17.4 5.4 18 1Z',
    ()=>modelAssistant(team,S,tr));
  assistant.hidden=!accountRoot.workspace;
  if(accountRoot.workspace)selectionTools({team,S,tr,opts,
    startComment:selection=>{switchSidebarTab('review');team.comments(selection)},
    startAI:selection=>{
      if(selection.text.length>8000)return showToast(tr('Select up to 8,000 characters.','请将选区控制在 8000 字以内。'),'warn');
      switchSidebarTab('assistant');modelAssistant(team,S,tr,{text:selection.text,path:S.activeTab});
    }
  });
  const helpPanel=menu(button(railBottom,'help','Help','帮助'));
  item(helpPanel,'Keyboard shortcuts','键盘快捷键',trigger('btn-shortcuts'),keybindingLabel('shortcuts'));
  item(helpPanel,'Source code','源代码',()=>window.open('https://github.com/Deep-X-Learning/everleaf','_blank','noopener,noreferrer'));
  item(helpPanel,'Documentation','使用文档',()=>window.open('https://docs.overleaf.com/','_blank','noopener,noreferrer'));
  move(by('btn-settings'),railBottom);
  const searchHead=create('div','side-title',by('sidebar-search'));
  by('sidebar-search').prepend(searchHead);
  label(searchHead,'Search','搜索');button(searchHead,'close','Close search','关闭搜索',()=>switchSidebarTab('files'));
  const grip=create('div','outline-resizer',side);
  by('sidebar-outline').before(grip);
  grip.title=tr('Resize file tree','调整文件树高度');
  grip.setAttribute('role','separator');
  function sizeTree(n){
    const pct=Math.max(12,Math.min(88,n));
    side.style.setProperty('--file-part',pct+'%');
    localStorage.setItem('file-tree-share',String(pct));
  }
  sizeTree(Number(localStorage.getItem('file-tree-share'))||51);
  grip.onpointerdown=e=>{
    e.preventDefault();grip.setPointerCapture(e.pointerId);
    grip.onpointermove=ev=>sizeTree((ev.clientY-side.getBoundingClientRect().top)/side.clientHeight*100);
    grip.onlostpointercapture=()=>grip.onpointermove=null;
  };
  grip.ondblclick=()=>sizeTree(51);
  for(const tab of rail.querySelectorAll('.sidebar-tab'))tab.addEventListener('click',e=>{
    if(tab.classList.contains('active')&&tab.dataset.tab?.match(/^(review|chat)$/)){
      e.stopImmediatePropagation();toggleSidebar();return;
    }
    if(tab.classList.contains('active')&&!side.classList.contains('collapsed')){
      e.stopImmediatePropagation();toggleSidebar();
    }
  },{...opts,capture:true});
  const fileHead=side.querySelector('#sidebar-files .sidebar-header');
  const fileTitle=button(fileHead,'down','Collapse file tree','折叠文件树',()=>{
    if(!side.classList.contains('paired'))switchSidebarTab('files');
    side.classList.remove('fold-outline');side.classList.toggle('fold-files');
  });
  label(fileTitle,'File tree','文件树');fileHead.prepend(fileTitle);
  const actions=fileHead.querySelector('.sidebar-actions');
  for(const id of ['btn-new-file','btn-new-folder','btn-upload-file'])move(by(id),hidden);
  Object.assign(deskUI.paths,{treeAdd:'M5 12h14M12 5v14',treeSort:'M3 6h18M3 12h11M3 18h5'});
  const plus=button(actions,'treeAdd','Add files','添加文件');
  const plusMenu=menu(plus,'right');
  plusMenu.classList.add('tree-popup');
  item(plusMenu,'New file','新建文件',trigger('btn-new-file'));
  item(plusMenu,'New folder','新建文件夹',trigger('btn-new-folder'));
  item(plusMenu,'Upload','上传',trigger('btn-upload-file'));
  const treeMenu=menu(button(actions,'treeSort','Sort by','排序方式'),'right');
  treeMenu.classList.add('tree-popup');
  button(actions,'close','Hide sidebar','收起侧栏',toggleSidebar);
  plus.hidden=!treeWritable();
  label(treeMenu,'Sort by','排序方式');
  for(const [key,en,cn] of [['name','Name','名称'],['type','File type','文件类型']]){
    const sort=item(treeMenu,en,cn,()=>{
      localStorage.setItem('tree-order',key+((localStorage.getItem('tree-order')||'name:asc')===key+':asc'?':desc':':asc'));
      renderFileTree();
    },'↕');
    sort.refresh=()=>{const [field,dir]=(localStorage.getItem('tree-order')||'name:asc').split(':');
      sort.classList.toggle('selected',field===key);
      sort.querySelector('kbd').textContent=field===key?(dir==='asc'?'↓':'↑'):'';
    };
  }
  const treeTools=submenu(viewMenu,'File tree','文件树');
  for(const id of ['btn-artifact-toggle','btn-search-file','btn-collapse-all'])move(by(id),treeTools);
  item(treeTools,'Clean build files…','清理编译文件…',clearBuild);
  deskUI.tabGlyphs=[];
  for (const [id,glyph] of [['files','doc'],['outline','list'],['search','find'],['git','git']]) {
    const tab=by('tab-'+id);
    const txt=tab.textContent.trim();
    tab.title=txt;
    tab.setAttribute('aria-label',txt);
    icon(tab,glyph);
    deskUI.tabGlyphs.push([tab,tab.firstChild]);
  }
  const outline=by('sidebar-outline');
  const head=button(outline,'down','Toggle outline','展开或收起大纲',()=>{
    if (!side.classList.contains('paired')) return switchSidebarTab('files');
    side.classList.remove('fold-files');side.classList.toggle('fold-outline');
    head.setAttribute('aria-expanded',String(!side.classList.contains('fold-outline')));
  });
  head.id='desk-outline';
  label(head,'File outline','文档大纲');
  outline.prepend(head);
  head.setAttribute('aria-expanded',String(!side.classList.contains('fold-outline')));
  if (!side.classList.contains('collapsed')) switchSidebarTab('files');
  else {
    side.classList.add("paired");
    outline.style.display="flex";
  }
  document.addEventListener('review-file',()=>{
    const figure=isFigure(S.activeTab);
    side.classList.toggle('figure-open',figure);
    comment.inert=figure;
    const forward=by('resize-pdf').querySelector('.desk-arrows .right');
    if(forward)forward.disabled=figure;
    head.disabled=figure;
    head.setAttribute('aria-expanded',String(!figure&&!side.classList.contains('fold-outline')));
  },opts);
  const bar=create('div','writebar',by('editor-pane'));
  by('editor-tabs').after(bar);
  const toggle=create('div','editor-toggle',bar);
  const source=button(toggle,'source','Edit LaTeX source','编辑 LaTeX 源码',()=>prose(false));
  const visual=button(toggle,'visual','Preview text formatting while editing','可视化编辑基础文本格式',()=>prose(true));
  label(source,'Code','源码');label(visual,'Visual','可视化');
  function prose(on) {
    proseOn=on;
    source.setAttribute('aria-pressed',String(!on));visual.setAttribute('aria-pressed',String(on));
    for(const {view} of S.editors.values()) view.dispatch({effects:proseSlot.reconfigure(proseExtension())});
  }
  prose(proseOn);
  create('span','desk-line',bar);
  function edit(action) {
    if(viewing&&action!==openSearchPanel&&action!==selectAll)return showToast(tr('Switch to Editing to make changes.','请切换到编辑模式后再修改。'),'warn');
    const view=S.editorView;
    if(!view) return;
    action(view);
    view.focus();
  }
  function wrap(open,end) {
    edit(view=>{
      const {from,to}=view.state.selection.main;
      const text=view.state.sliceDoc(from,to);
      view.dispatch({changes:{from,to,insert:open+text+end},
        selection:{anchor:from+open.length,head:to+open.length},scrollIntoView:true,userEvent:'input'});
    });
  }
  if(accountRoot.workspace){
    const bot=button(bar,'bot','AI Assistant','AI 助手');
    const commands=menu(bot);
    commands.classList.add('prompt-actions');
    const form=create('form','quick-question',commands);
    form.append(bot.firstElementChild.cloneNode(true));
    const input=create('input','',form);
    input.autocomplete='off';
    const send=button(form,'right','Prepare prompt','准备提示词');
    send.type='submit';send.disabled=true;
    input.oninput=()=>{send.disabled=!input.value.trim()};
    function prepare(question){
      if(!question)return;
      const state=S.editorView?.state,range=state?.selection.main;
      const selection=range&&!range.empty?state.sliceDoc(range.from,range.to):'';
      close();switchSidebarTab('assistant');
      modelAssistant(team,S,tr,question+(selection?'\n\n'+selection:''));
      input.value='';input.oninput();
    }
    input.onkeydown=e=>{if(!e.isComposing&&e.key==='Enter'&&!input.value){e.preventDefault();commands.querySelector('.menu-item').click()}};
    form.onsubmit=e=>{e.preventDefault();prepare(input.value.trim())};
    for(const [name,cn,prompt,zh] of [
      ['Title Generator','生成标题','Suggest three concise academic titles for the following text:','请为以下内容拟三个简洁的学术标题：'],
      ['Abstract Generator','生成摘要','Draft an academic abstract based only on the following text:','请仅根据以下内容撰写学术摘要：'],
      ['Keywords Generator','生成关键词','Extract five research keywords from the following text:','请从以下内容提取五个研究关键词：']
    ])item(commands,name,cn,()=>prepare(tr(prompt,zh)));
    divider(commands);
    const customPrompt=item(commands,'Custom prompt','自定义提示词',e=>{e.stopPropagation();input.focus()});
    customPrompt.addEventListener('click',()=>input.select());
    bot.addEventListener('click',()=>{
      input.placeholder=tr('Ask AI for help with anything','向 AI 助手提问');
      input.setAttribute('aria-label',input.placeholder);
      if(!commands.hidden)input.focus();
    });
    create('span','desk-line',bar);
  }
  button(bar,'undo','Undo','撤销',()=>edit(undo));
  button(bar,'redo','Redo','重做',()=>edit(redo));
  create('span','desk-line',bar);
  const normal=button(bar,"down","Paragraph style","段落样式");
  icon(normal,'typeSize');
  normal.firstElementChild.classList.add('type-size');
  const styles=menu(normal);
  styles.classList.add('paragraph-options');
  addStyles(styles);
  create('span','desk-line',bar);
  button(bar,'bold','Bold','加粗',()=>edit(v=>formatSelection(v,'textbf')));
  button(bar,'italic','Italic','斜体',()=>edit(v=>formatSelection(v,'textit')));
  create('span','desk-line',bar);
  mathOptions(menu(button(bar,'formula','Math','数学公式')));
  button(bar,'math','Symbol','符号',symbols).textContent='Ω';
  const quick=create('div','quick-insert',bar);
  button(quick,'link','Insert link','插入链接',insertLink,'insertLink');
  const canComment=()=>!!S.activeTab&&!!S.editorView&&team.room()?.access!=='view';
  function addComment(){
    if(!canComment())return;
    const state=S.editorView.state,range=state.selection.main;
    const line=state.doc.lineAt(range.from);
    const anchor={file:S.activeTab,line:line.number,
      from:range.empty?line.from+line.text.indexOf(line.text.trim()):range.from,
      to:range.empty?line.from+line.text.trimEnd().length:range.to,
      text:range.empty?line.text.trim():state.sliceDoc(range.from,range.to)};
    anchor.column=anchor.from-line.from;
    switchSidebarTab('review');
    team.comments(anchor);
  }
  if(accountRoot.workspace){
    const note=button(quick,'addNote','Add comment','添加评论',addComment);
    const updateNote=()=>{note.disabled=!canComment()};
    for(const evt of ['review-file','track-access'])document.addEventListener(evt,updateNote,opts);
    updateNote();
  }
  button(quick,'tagRef','Cross-reference','交叉引用',reference);
  button(quick,'citeBook','Citation','文献引用',citation);
  button(quick,'image','Insert figure','插入图片',()=>pick('Figure','图片',S.files.filter(p=>/\.(jpe?g|pdf|png)$/i.test(p)&&!p.startsWith('build/')).map(p=>[p,p]),insertFigure),'insertImage');
  const tableButton=button(bar,'table','Insert table','插入表格',null,'insertTable');
  const grid=menu(tableButton,'left');grid.classList.add('table-chooser');
  const dimensions=create('div','grid-heading',grid);
  const squares=create('div','table-squares',grid);
  function markGrid(r,c){
    dimensions.textContent=tr('Insert '+r+'×'+c+' table','插入 '+r+'×'+c+' 表格');
    [...squares.children].forEach((cell,i)=>cell.classList.toggle('chosen',Math.floor(i/10)<r&&i%10<c));
  }
  for(let r=1;r<=10;r++)for(let c=1;c<=10;c++){
    const cell=create('button','grid-cell',squares);
    cell.setAttribute('aria-label',r+'×'+c);
    cell.onpointerenter=cell.onfocus=()=>markGrid(r,c);
    cell.onclick=()=>{
      const row=Array(c).fill(' ').join('& ')+'\\\\';
      wrap('\\begin{tabular}{'+'l'.repeat(c)+'}\n  ',Array(r).fill(row).join('\n  ')+'\n\\end{tabular}');
    };
  }
  tableButton.addEventListener('click',()=>markGrid(1,1));
  markGrid(1,1);

  create('span','desk-line',bar);
  button(bar,'list','Bulleted list','项目符号列表',()=>wrap('\\begin{itemize}\n  \\item ','\n\\end{itemize}'));
  const extraText=menu(button(bar,'more','More formatting','更多格式'),'right');
  item(extraText,'Table','表格',table);
  item(extraText,'Link','链接',insertLink);
  if(accountRoot.workspace){
    const comment=item(extraText,'Add comment','添加评论',addComment);
    comment.refresh=()=>{comment.disabled=!canComment()};
  }
  item(extraText,'Bold','加粗',()=>edit(v=>formatSelection(v,'textbf')));
  item(extraText,'Italic','斜体',()=>edit(v=>formatSelection(v,'textit')));
  item(extraText,'Symbol','符号',symbols);
  item(extraText,'Underline','下划线',()=>wrap('\\underline{','}'));
  item(extraText,'Citation','引用',citation);
  item(extraText,'Cross-reference','交叉引用',reference);
  item(extraText,'Copy link','复制链接',trigger('btn-copy-link'));
  item(extraText,'Locate in tree','在文件树中定位',trigger('btn-locate-file'));
  item(extraText,'Word count','字数统计',trigger('btn-wordcount'));
  button(bar,'find','Find in source','在源码中搜索',()=>edit(openSearchPanel));

  const writingStatus=create('button','desk-action',bar);
  writingStatus.id='writing-status';writingStatus.dataset.off=String(!prefEnabled('writing'));
  writingStatus.onclick=()=>{
    if(!prefEnabled('writing')&&!activeFor(S.projectName)){localStorage.setItem('desk-writing','1');refreshEditorOptions();return}
    team.tracks.nextWriting();
  };
  team.tracks.writingStatus();
  const editMode=button(bar,'pencil','Editor mode','编辑模式');
  const modes=menu(editMode,'right');
  label(editMode,'Editing','编辑');
  const stateText=deskUI.texts.at(-1);
  icon(editMode,'down');
  editMode.id='editor-mode';
  function setEditing(readOnly,tracking=false){
    team.tracks.setMode(tracking);

    viewing=readOnly;
    refreshExtensions();
    if(!extensionsAllowed()&&side.querySelector('.code-pane'))switchSidebarTab('files');
    updateActionMenus();
    plus.hidden=!treeWritable();
    for(const {view} of S.editors.values())view.dispatch({effects:viewModeSlot.reconfigure(viewModeExtension())});
    const review=team.tracks.enabled();
    stateText[1]=viewing?'Viewing':review?'Reviewing':'Editing';stateText[2]=viewing?'只读':review?'审阅':'编辑';
    editMode.dataset.mode=viewing?'view':review?'review':'edit';
    editMode.disabled=false;
    if(accountRoot.workspace)modes.lastElementChild.hidden=team.room()?.access!=='view';
    if(popup?.panel===modes)close();
    if(team.room()?.access==='view'&&['chat','assistant','references'].includes(document.querySelector('.sidebar-tab.active')?.dataset.tab))switchSidebarTab('files');
    editMode.querySelectorAll('path')[1].setAttribute('d',viewing?eyePath:review?reviewPath:editPath);
    bar.classList.toggle('viewing',viewing);translateDesk();
  }
  modes.classList.add('mode-options');
  const locked=()=>['review','view'].includes(team.room()?.access);
  choice(modes,'Editing','编辑',()=>setEditing(false),()=>!viewing&&!team.tracks.enabled(),locked);
  if(accountRoot.workspace)choice(modes,'Reviewing','审阅',()=>setEditing(false,true),()=>!viewing&&team.tracks.enabled(),()=>team.room()?.access==='view');
  document.addEventListener('track-access',()=>setEditing(team.room()?.access==='view',team.tracks.enabled()),opts);

  choice(modes,'Viewing','只读',()=>setEditing(true),()=>viewing);
  modes.lastElementChild.classList.add('view-only');
  for(const [i,row] of [...modes.children].entries()){
    const copy=create('span','mode-description',row);
    copy.append(row.querySelector('.desk-text'));
    const detail=create('small','',copy);
    if(i===0)label(detail,'Edit content directly','直接编辑内容');
    else if(i===1&&accountRoot.workspace)label(detail,'Edits become suggestions','修改将作为建议提交');
    else label(detail,'Can view content','可以查看内容');
    icon(row,'pencil');
    if(row.classList.contains('view-only'))row.querySelector('path').setAttribute('d',eyePath);
    else row.querySelector('path').setAttribute('d',i?reviewPath:editPath);
  }
  setEditing(viewing||team.room()?.access==="view",team.tracks.enabled());
  const editorSize=new ResizeObserver(([entry])=>{
    bar.classList.toggle('compact',entry.contentRect.width<760);
    bar.classList.toggle('narrow',entry.contentRect.width<684);
    bar.classList.toggle('tiny',entry.contentRect.width<476);
  });
  editorSize.observe(bar);
  opts.signal.addEventListener('abort',()=>{editorSize.disconnect();if(viewing)setEditing(false,team.tracks.enabled())});
  for(const id of ['shortcuts','wordcount']){
    const panel=by(id+'-title').parentElement;
    button(panel,'close','Close','关闭',()=>by(id+'-popup').classList.remove('open'));
    const foot=create('div','pref-footer',panel);
    label(button(foot,'done','Close','关闭',()=>by(id+'-popup').classList.remove('open')),'Close','关闭');
  }
  button(by('modal-title').parentNode,'close','Close','关闭',closeModal);
  const arrows=create('div','desk-arrows',by('resize-pdf'));
  arrows.title=''
  for(const evt of ['mousedown','dblclick']) arrows.addEventListener(evt,e=>e.stopPropagation());
  const syncLabels=navigation(arrows,syncTexForwardSearch,()=>{
    if(!native.hidden)return showToast(tr('Choose Everleaf in PDF Viewer to locate source.','请将 PDF 查看器切换为 Everleaf 后定位源码。'),'warn');
    by('log-panel').classList.remove('open');
    const container=by('pdf-container');
    const page=visiblePdfPage(container);
    if(!page||S.pdfPreview!=='pdf'||!S.pdfDoc)
      return showToast(tr('Open the compiled PDF first.','请先打开编译后的 PDF。'),'warn');
    const rect=container.getBoundingClientRect();
    const left=rect.left+container.clientLeft,top=rect.top+container.clientTop;
    const right=left+container.clientWidth,bottom=top+container.clientHeight;
    function jump(canvas,x,y,text){
      const box=canvas.getBoundingClientRect(),scale=Number(canvas.dataset.scale);
      return syncTexInverseSearch(Number(canvas.dataset.pageNum),(x-box.left)/scale,(y-box.top)/scale,text);
    }
    const selection=window.getSelection();
    if(selection?.rangeCount&&!selection.isCollapsed&&container.contains(selection.anchorNode)&&container.contains(selection.focusNode)){
      for(const r of selection.getRangeAt(0).getClientRects()){
        if(!r.width||!r.height||r.bottom<=top||r.top>=bottom||r.right<=left||r.left>=right)continue;
        const x=(Math.max(left,r.left)+Math.min(right,r.right))/2;
        const y=(Math.max(top,r.top)+Math.min(bottom,r.bottom))/2;
        const wrapper=document.elementFromPoint(x,y)?.closest('.pdf-page-wrapper');
        if(wrapper&&container.contains(wrapper))return jump(wrapper.querySelector('canvas'),x,y,selection.toString().trim());
      }
    }
    const canvas=container.querySelector('canvas[data-page-num="'+page+'"]');
    if(!canvas)return showToast(t('no_pdf'),'warn');
    const box=canvas.getBoundingClientRect();
    return jump(canvas,(Math.max(left,box.left)+Math.min(right,box.right))/2,
      (Math.max(top,box.top)+Math.min(bottom,box.bottom))/2);
  });
  deskUI.titles.push(...syncLabels);
  translateDesk();
}


// ── Start ──
init().catch(err => {
  const overlay=document.getElementById('loading-overlay');
  if(overlay)overlay.textContent=t("load_error")+": "+err.message;
  console.error(err);
});
