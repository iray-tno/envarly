import type { FeatureIconName, TrustIconName, WorkflowIconName } from '../components/LandingIcon';

export const GITHUB_URL = 'https://github.com/iray-tno/envarly';
export const PORTAL_URL = 'https://iray-tno.github.io/';
export const RELEASE_URL = 'https://github.com/iray-tno/envarly/releases/latest';
export const STORYBOOK_URL = '/envarly/storybook/';
export const REPORTS_URL = '/envarly/reports/';
export const VERSION = '1.9.0';
export const WINGET_COMMAND = 'winget install Envarly.Envarly';

export type LandingLang = 'en' | 'ja' | 'zh-CN' | 'ru' | 'ko' | 'vi';

export const LANGUAGES: Array<{ code: LandingLang; path: string; label: string }> = [
  { code: 'en', path: '/envarly/', label: 'English' },
  { code: 'ja', path: '/envarly/ja/', label: '日本語' },
  { code: 'zh-CN', path: '/envarly/zh-cn/', label: '简体中文' },
  { code: 'ru', path: '/envarly/ru/', label: 'Русский' },
  { code: 'ko', path: '/envarly/ko/', label: '한국어' },
  { code: 'vi', path: '/envarly/vi/', label: 'Tiếng Việt' },
];

export type LandingCopy = {
  lang: LandingLang;
  title: string;
  description: string;
  ogDescription: string;
  canonicalPath: string;
  nav: {
    features: string;
    cli: string;
    faq: string;
    download: string;
  };
  hero: {
    eyebrow: string;
    headline: string;
    lead: string;
    download: string;
    github: string;
    trust: Array<{
      icon: TrustIconName;
      label: string;
    }>;
  };
  install: {
    label: string;
    copy: string;
    copied: string;
  };
  screenshots: {
    videoAlt: string;
    pathEditorAlt: string;
    applyModalAlt: string;
    videoLabel: string;
    firstLabel: string;
    secondLabel: string;
    prevLabel: string;
    nextLabel: string;
    tabs: [string, string, string];
    captions: [string, string, string];
  };
  workflow: {
    heading: string;
    lead: string;
    steps: Array<{
      icon: WorkflowIconName;
      title: string;
      desc: string;
    }>;
  };
  featuresHeading: string;
  featuresLead: string;
  features: Array<{
    icon: FeatureIconName;
    title: string;
    desc: string;
  }>;
  otherFeaturesHeading: string;
  otherFeatures: Array<{
    icon: FeatureIconName;
    title: string;
    desc: string;
  }>;
  comparison: {
    heading: string;
    lead: string;
    columns: {
      capability: string;
      windows: string;
      envarly: string;
    };
    rows: Array<{
      capability: string;
      windows: string;
      windowsState: 'none' | 'partial';
      envarly: string;
    }>;
  };
  cli: {
    badge: string;
    heading: string;
    lead: string;
    dryRunPill: string;
    tabs: [
      { id: string; label: string; summary: string; code: string },
      { id: string; label: string; summary: string; code: string },
      { id: string; label: string; summary: string; code: string },
      { id: string; label: string; summary: string; code: string },
    ];
    note: string;
    docsLink: string;
  };
  cta: {
    heading: string;
    lead: string;
  };
  audience: {
    heading: string;
    paragraphs: string[];
  };
  stack: {
    label: string;
    items: string[];
  };
  privacyNote: string;
  faq: {
    heading: string;
    items: Array<{ id: string; question: string; answer: string }>;
    cliSetup: string;
    cliDocs: string;
  };
  footer: {
    copyright: string;
    releases: string;
    license: string;
    breadcrumb: string;
  };
};

export const enCopy: LandingCopy = {
  faq: {
    heading: 'Frequently asked questions',
    items: [
      {
        id: 'windows-editor',
        question: 'How does Envarly differ from the Windows environment variable editor?',
        answer: 'Envarly lets you stage multiple environment variable changes and review their diffs before applying them. It also includes a PATH list editor with folder selection and path checks, secret detection, and encrypted snapshots.',
      },
      {
        id: 'path',
        question: 'Can I add folders to PATH and change their order?',
        answer: 'Yes. In the PATH list editor, type a folder path or choose a folder, then drag entries to reorder them. You can also move between rows with the arrow keys and reorder with Alt + Up/Down. Stage the edit and review the diff before applying it.',
      },
      {
        id: 'preview',
        question: 'Can I review environment variable changes before saving them?',
        answer: 'Yes. Editing and staging do not write to the registry. The Apply dialog shows additions, changes, and deletions together, including before-and-after values and PATH entry diffs. Only confirming Apply writes the staged changes.',
      },
      {
        id: 'snapshots',
        question: 'Can I back up environment variables and restore an earlier state?',
        answer: 'Yes. Save a named snapshot, or use the automatic snapshot taken before applying changes in the app. Restoring a snapshot stages the changes for review, including deletion of variables added since that snapshot. Snapshots are encrypted with Windows DPAPI and can only be decrypted by the same Windows account on the same PC; they are not portable backups.',
      },
      {
        id: 'admin',
        question: 'Can I use Envarly without administrator privileges?',
        answer: 'Yes. You can view User and System variables and edit your own User variables without elevation. Changing System variables or editing another account requires administrator privileges. Envarly can restart with elevation when needed.',
      },
      {
        id: 'terminal',
        question: 'Why are my changed environment variables not reflected in the terminal?',
        answer: 'An already running process keeps its own environment. Envarly notifies Windows after applying changes, so apps started afterwards from the Start menu or Explorer see the new values, but it cannot replace the environment of an existing shell. After applying, Envarly shows a one-line command that refreshes an open PowerShell, Git Bash, or cmd window in place (envarly shell-sync). For other apps, the Running processes view shows which variables still have old values; restart those apps, or the editor that launched them.',
      },
      {
        id: 'cli',
        question: 'Can I use Envarly from the command line or scripts?',
        answer: 'Yes. get, list, export, doctor, and check read; set, delete, import, path, and snapshot restore make changes. Write commands default to a dry run and only modify the registry when you add --apply. shell-sync refreshes an open terminal, process diff compares a running app with the registry, and profile switches a set of variables in one terminal. Run envarly --help to see the commands and options.',
      },
    ],
    cliSetup: 'Run these commands from a terminal. Add the Envarly installation folder to PATH using the app, or invoke envarly.exe by its full path.',
    cliDocs: 'CLI usage and examples',
  },
  lang: 'en',
  title: 'Envarly — Windows Environment Variable Manager',
  description: 'Preview every change as a diff before it touches the registry. Safe PATH editing, secret detection, encrypted snapshots. Free and open source for Windows 10/11.',
  ogDescription: 'Preview every change as a diff before it touches the registry. Safe PATH editing, secret detection, encrypted snapshots. Free and open source for Windows 10/11.',
  canonicalPath: '/envarly/',
  nav: {
    features: 'Features',
    cli: 'CLI',
    faq: 'FAQ',
    download: 'Download',
  },
  hero: {
    eyebrow: `Windows Environment Variable Manager · v${VERSION}`,
    headline: 'Preview every change before it touches the Windows registry.',
    lead: 'Edit, audit, and protect your Windows environment variables. Preview every change before applying, clean up PATH entries with folder pickers, and keep registry writes intentional.',
    download: `Download v${VERSION} for Windows`,
    github: 'View on GitHub →',
    trust: [
      { icon: 'shield-check', label: 'No telemetry' },
      { icon: 'lock', label: 'DPAPI encrypted snapshots' },
      { icon: 'code', label: 'MIT open source' },
      { icon: 'windows', label: 'Windows 10 & 11' },
    ],
  },
  install: {
    label: 'Or install with WinGet:',
    copy: 'Copy',
    copied: 'Copied!',
  },
  screenshots: {
    videoAlt: 'Envarly — short walkthrough: fixing a broken PATH entry and reviewing the change before applying it',
    pathEditorAlt: 'Envarly — PATH editor with per-entry validation and staged change',
    applyModalAlt: 'Envarly — Apply confirmation modal with Full diff view for PATH entries',
    videoLabel: 'Walkthrough video',
    firstLabel: 'Screenshot 1',
    secondLabel: 'Screenshot 2',
    prevLabel: 'Previous screenshot',
    nextLabel: 'Next screenshot',
    tabs: ['Walkthrough', 'PATH editor', 'Diff review'],
    captions: [
      'Fix a broken PATH entry, stage the edit, and review the diff before applying.',
      'Validate every PATH entry live, drag to reorder, or pick folders inline.',
      'Inspect every addition, edit, and deletion in one diff modal before writing.',
    ],
  },
  workflow: {
    heading: 'How it works',
    lead: 'Every edit follows a three-step staging flow, so the Windows registry is never modified by accident.',
    steps: [
      {
        icon: 'pencil',
        title: 'Stage your edits',
        desc: 'Edit variables, drag PATH entries, or import .json, .reg, and .env files. Changes stay local in the staging area with full undo.',
      },
      {
        icon: 'diff',
        title: 'Review the full diff',
        desc: 'Open Apply to inspect every addition, edit, deletion, and PATH delta in one place — with secret alerts and an automatic backup snapshot.',
      },
      {
        icon: 'refresh',
        title: 'Apply and sync terminals',
        desc: 'Write verified changes with rollback on failure, notify Windows, and copy a one-line shell-sync command for already-open terminals.',
      },
    ],
  },
  featuresHeading: 'Features',
  featuresLead: 'Everything you need to manage environment variables safely.',
  features: [
    {
      icon: 'diff',
      title: 'Diff preview',
      desc: 'Every staged change is shown as a diff before you click Apply — nothing reaches the registry without going through this review.',
    },
    {
      icon: 'key',
      title: 'Secret detection',
      desc: 'Name-based heuristics and value-pattern matching across 35+ token formats — GitHub, AWS, Anthropic, Stripe, npm, and more.',
    },
    {
      icon: 'external-change',
      title: 'External change detection',
      desc: 'Detects registry changes made by other processes while Envarly is open. Shows a diff with selective apply per entry.',
    },
    {
      icon: 'snapshot',
      title: 'Snapshots & demo mode',
      desc: 'Save named snapshots of your full environment, encrypted with DPAPI. Demo mode opens realistic sample data for screenshots and walkthroughs without touching your registry.',
    },
  ],
  otherFeaturesHeading: 'Also included',
  otherFeatures: [
    {
      icon: 'path',
      title: 'Practical PATH editor',
      desc: 'Reorder entries, validate each one with a live ✓ / ✗ existence check, switch between list and plain text, move through rows with the keyboard, and choose folders — all without leaving the editor.',
    },
    {
      icon: 'guidance',
      title: 'Environment guidance',
      desc: 'Shows short descriptions for well-known variables and warns on unresolvable %VAR% references in path entries.',
    },
    {
      icon: 'undo',
      title: 'Local undo before staging',
      desc: 'Multi-step Ctrl+Z in the detail panel before staging. Drag reorders and text edits are independent undo steps.',
    },
    {
      icon: 'progress',
      title: 'Apply progress & log',
      desc: 'A progress bar and per-variable log show exactly what happened while staged changes are written to the registry.',
    },
    {
      icon: 'transfer',
      title: 'Import / Export',
      desc: 'Read and write .json and .reg formats, plus export to PowerShell, DSC, and Ansible-friendly files. Preview before any write.',
    },
    {
      icon: 'resize',
      title: 'Resizable panels',
      desc: 'Drag the sidebar and snapshots panel to the width you want. Sizes are remembered across restarts.',
    },
    {
      icon: 'search',
      title: 'Check command',
      desc: "Find out why a command isn't found — searches the effective PATH for a name or exe path and flags shadowed duplicates.",
    },
    {
      icon: 'terminal',
      title: 'Command-line interface',
      desc: 'Read, export, and edit environment variables from scripts. Write commands default to a dry run and require --apply to save changes.',
    },
    {
      icon: 'refresh',
      title: 'Refresh open terminals',
      desc: 'After applying, copy a one-line command that brings an open PowerShell, Git Bash, or cmd window up to date without a restart. The Running processes view shows which running apps still have old values.',
    },
    {
      icon: 'profile',
      title: 'Terminal profiles',
      desc: 'Switch a set of variables in one terminal, such as a JDK version or proxy on and off, from a plain TOML file, and switch back with one command. Nothing is written to the registry.',
    },
  ],
  comparison: {
    heading: 'Windows built-in editor vs. Envarly',
    lead: 'The built-in dialog works for a quick tweak, until a single typo breaks PATH or deletes a key you cannot recover.',
    columns: {
      capability: 'Capability',
      windows: 'Windows built-in',
      envarly: 'Envarly',
    },
    rows: [
      {
        capability: 'Diff review before writing',
        windows: 'Writes immediately on OK with no diff',
        windowsState: 'none',
        envarly: 'Staged diff modal for every edit, import, and restore',
      },
      {
        capability: 'PATH editing & validation',
        windows: 'Plain list, no existence checks or drag reorder',
        windowsState: 'partial',
        envarly: 'Drag/keyboard reorder, live ✓/✗ checks, folder picker, %VAR% lint',
      },
      {
        capability: 'Backup & rollback',
        windows: 'Manual registry export only',
        windowsState: 'none',
        envarly: 'DPAPI-encrypted snapshots (auto before apply) & multi-step undo',
      },
      {
        capability: 'Secret protection',
        windows: 'No detection or masking',
        windowsState: 'none',
        envarly: 'Flags 35+ token formats and warns before export',
      },
      {
        capability: 'Diagnostics & command lookup',
        windows: 'None built in',
        windowsState: 'none',
        envarly: 'Detects wrong REG_SZ, broken refs, duplicates & shadowed commands',
      },
      {
        capability: 'Open terminals & running apps',
        windows: 'Must restart terminals manually',
        windowsState: 'none',
        envarly: 'One-line shell-sync & Running processes diff inspector',
      },
      {
        capability: 'CLI & automation',
        windows: 'setx truncates at 1024 chars with no dry run',
        windowsState: 'partial',
        envarly: 'Dry-run by default (--apply), path, doctor, profile & snapshot',
      },
    ],
  },
  cli: {
    badge: 'Same binary · GUI & CLI',
    heading: 'Built for scripts and terminals, too',
    lead: 'Pass arguments to the same envarly.exe binary to script PATH cleanup, refresh open shells, switch profiles, or run CI diagnostics. Every write command is dry-run by default.',
    dryRunPill: 'dry-run by default · --apply to write',
    tabs: [
      {
        id: 'path',
        label: 'PATH cleanup',
        summary: 'Preview dead or duplicate PATH entries, append folders safely, and check which executable actually runs.',
        code: [
          '# Dry-run: preview missing and duplicate PATH entries',
          'envarly path clean',
          '',
          '# Add a directory only if no equivalent entry exists',
          'envarly path add C:\\tools --scope user --apply',
          '',
          '# See which node.exe wins on PATH and what it shadows',
          'envarly check node',
        ].join('\n'),
      },
      {
        id: 'sync',
        label: 'Shell sync & inspect',
        summary: 'Refresh an already-open terminal in place without restarting it, or inspect stale values in a running app.',
        code: [
          '# Refresh this PowerShell window in place',
          'envarly shell-sync --shell pwsh | Out-String | Invoke-Expression',
          '',
          '# Same in Git Bash',
          'eval "$(envarly shell-sync --shell bash)"',
          '',
          '# Inspect which variables a running process still has old values for',
          'envarly process list code',
          'envarly process diff 12345',
        ].join('\n'),
      },
      {
        id: 'profiles',
        label: 'Terminal profiles',
        summary: 'Switch a set of variables (like JDK versions or proxy settings) inside one terminal from a plain TOML file — zero registry writes.',
        code: [
          '# Create a plain TOML profile from existing variables',
          'envarly profile new java21 --from JAVA_HOME',
          '',
          '# Apply it to this terminal only (never touches the registry)',
          'envarly profile use java21 --shell pwsh | Out-String | Invoke-Expression',
          '',
          '# Restore the terminal back to its previous environment',
          'envarly profile off --shell pwsh | Out-String | Invoke-Expression',
        ].join('\n'),
      },
      {
        id: 'doctor',
        label: 'Doctor & snapshots',
        summary: 'Run full environment diagnostics from scripts, preview .env imports, or diff and restore encrypted snapshots.',
        code: [
          '# Run the GUI diagnostics (exits 2 if any issues need attention)',
          'envarly doctor',
          '',
          '# Preview a .env import diff (add --apply when ready)',
          'envarly import .env --format dotenv --scope user',
          '',
          '# Diff or roll back to the latest encrypted snapshot',
          'envarly snapshot diff latest',
          'envarly snapshot restore latest --apply',
        ].join('\n'),
      },
    ],
    note: 'Text output masks detected secrets by default (pass --show-secrets to reveal).',
    docsLink: 'Full CLI reference →',
  },
  cta: {
    heading: 'Ready for safer Windows environment editing?',
    lead: 'Free, open source, and offline-first. Install via WinGet or grab the installer, MSI, or portable ZIP from GitHub Releases.',
  },
  audience: {
    heading: 'Who is it for?',
    paragraphs: [
      'Envarly is built for developers and power users on Windows 10 and 11 who frequently edit User and System environment variables — and want a safer, more visual alternative to the built-in Windows Settings panel.',
      'Whether you are managing a cluttered PATH variable, rotating API keys stored as environment variables, importing a team\'s .env baseline, or restoring a snapshot after a bad install — Envarly gives you full visibility before any registry write happens.',
    ],
  },
  stack: {
    label: 'Built with',
    items: ['Tauri v2', 'React 19', 'TypeScript', 'Hozo', 'Tailwind CSS v4', 'Rust'],
  },
  privacyNote: "No telemetry in the app — its only network call is a daily version check against GitHub. (This website uses analytics; the app doesn't.)",
  footer: {
    copyright: '© 2026 Envarly · MIT License',
    releases: 'Releases',
    license: 'License',
    breadcrumb: 'Breadcrumb',
  },
};

export const jaCopy: LandingCopy = {
  faq: {
    heading: 'よくある質問',
    items: [
      {
        id: 'windows-editor',
        question: 'Envarly は、Windows 標準の環境変数エディターと何が違いますか？',
        answer: 'Envarly は、複数の環境変数の変更をステージし、適用前に差分をまとめて確認できます。フォルダー選択とパスの存在確認に対応した PATH リストエディター、シークレット検出、暗号化スナップショットも備えています。',
      },
      {
        id: 'path',
        question: 'PATH にフォルダーを追加したり、順番を変更したりできますか？',
        answer: 'はい。PATH のリストエディターでパスを入力するか、フォルダーを選んで追加し、ドラッグで順番を変更できます。上下キーで行を移動し、Alt + 上下キーで並べ替えることもできます。編集後にステージし、差分を確認してから適用します。',
      },
      {
        id: 'preview',
        question: '環境変数の変更内容を、保存する前に確認できますか？',
        answer: 'はい。編集やステージの時点ではレジストリに書き込みません。適用ダイアログで追加・変更・削除をまとめて確認でき、変更前後の値や PATH のエントリーごとの差分も表示されます。適用を確定したときに、ステージした変更を書き込みます。',
      },
      {
        id: 'snapshots',
        question: '環境変数をバックアップして、変更前の状態に戻せますか？',
        answer: 'はい。名前付きスナップショットを保存でき、アプリでの変更適用前にも自動保存されます。復元する際は差分がステージされ、スナップショット作成後に追加された変数の削除も含めて確認できます。スナップショットは Windows DPAPI で暗号化され、同じ PC の同じ Windows アカウントでのみ復号できます。別の PC に持ち運ぶためのバックアップではありません。',
      },
      {
        id: 'admin',
        question: '管理者権限なしでも使えますか？',
        answer: 'はい。管理者権限がなくても User・System の環境変数を表示でき、自分の User 変数を編集できます。System 変数の変更や別アカウントの編集には管理者権限が必要です。必要なときはアプリから管理者として再起動できます。',
      },
      {
        id: 'terminal',
        question: '変更した環境変数がターミナルに反映されないのはなぜですか？',
        answer: '起動済みのプロセスは、それぞれの環境変数を保持しているためです。Envarly は適用後に Windows へ変更を通知するので、その後スタートメニューやエクスプローラーから起動したアプリには新しい値が反映されます。ただし、実行中のシェルの環境変数を置き換えることはできません。適用後に表示される 1 行のコマンド（envarly shell-sync）を実行すると、開いている PowerShell・Git Bash・cmd をその場で最新にできます。そのほかのアプリは「実行中のプロセス」画面で古い値のままの変数を確認し、アプリやその起動元のエディターを再起動してください。',
      },
      {
        id: 'cli',
        question: 'Envarly をコマンドラインやスクリプトから使えますか？',
        answer: 'はい。読み取り用の get・list・export・doctor・check と、変更用の set・delete・import・path・snapshot restore を利用できます。変更用コマンドは既定ではドライランになり、--apply を付けたときだけレジストリへ書き込みます。shell-sync は開いているターミナルを最新にし、process diff は実行中のアプリとレジストリを比較し、profile は 1 つのターミナルで変数のセットを切り替えます。envarly --help でコマンドとオプションを確認できます。',
      },
    ],
    cliSetup: 'ターミナルから実行してください。アプリで Envarly のインストール先を PATH に追加するか、envarly.exe をフルパスで指定します。',
    cliDocs: 'CLI の使い方と実行例',
  },
  lang: 'ja',
  title: 'Envarly — Windows 環境変数マネージャー',
  description: '変更はレジストリに書き込む前に必ず差分プレビュー。安全なPATH編集、シークレット検出、暗号化スナップショットに対応した無料のオープンソースGUI。Windows 10/11向け。',
  ogDescription: '変更はレジストリに書き込む前に必ず差分プレビュー。安全なPATH編集、シークレット検出、暗号化スナップショットに対応した無料のオープンソースGUI。Windows 10/11向け。',
  canonicalPath: '/envarly/ja/',
  nav: {
    features: '機能',
    cli: 'CLI',
    faq: 'FAQ',
    download: 'ダウンロード',
  },
  hero: {
    eyebrow: `Windows 環境変数マネージャー · v${VERSION}`,
    headline: '変更は、すべて差分を見てから。',
    lead: 'Windows の環境変数を、編集・確認・保護。適用前にすべての変更をプレビューし、フォルダ選択付きの PATH 編集で、レジストリへの書き込みを意図したものにできます。',
    download: `Windows 版 v${VERSION} をダウンロード`,
    github: 'GitHub で見る →',
    trust: [
      { icon: 'shield-check', label: 'テレメトリなし' },
      { icon: 'lock', label: 'DPAPI 暗号化スナップショット' },
      { icon: 'code', label: 'MIT オープンソース' },
      { icon: 'windows', label: 'Windows 10 / 11' },
    ],
  },
  install: {
    label: 'または WinGet でインストール:',
    copy: 'コピー',
    copied: 'コピーしました！',
  },
  screenshots: {
    videoAlt: 'Envarly — 短いウォークスルー: 壊れた PATH エントリを修正し、適用前に変更内容を確認する',
    pathEditorAlt: 'Envarly — エントリごとの検証とステージ済み変更を表示する PATH エディター',
    applyModalAlt: 'Envarly — PATH エントリの詳細差分を表示する適用確認モーダル',
    videoLabel: 'ウォークスルー動画',
    firstLabel: 'スクリーンショット 1',
    secondLabel: 'スクリーンショット 2',
    prevLabel: '前のスクリーンショット',
    nextLabel: '次のスクリーンショット',
    tabs: ['ウォークスルー', 'PATH エディター', '適用前の差分確認'],
    captions: [
      '壊れた PATH エントリを修正してステージし、差分を確認してから適用する流れ。',
      'エントリごとの存在確認、ドラッグ並べ替え、フォルダー選択を 1 画面で。',
      '追加・変更・削除を 1 つの差分モーダルでまとめて確認してから反映。',
    ],
  },
  workflow: {
    heading: '安全な 3 ステップ',
    lead: 'すべての変更はステージングを経由するため、うっかりレジストリを壊す心配がありません。',
    steps: [
      {
        icon: 'pencil',
        title: 'ローカルで編集・ステージ',
        desc: '変数の編集、PATH の並べ替え、.json / .reg / .env の取り込みを行っても、まずはステージング領域に留まります。',
      },
      {
        icon: 'diff',
        title: '差分をまとめてレビュー',
        desc: 'Apply を開くと追加・変更・削除と PATH の差分を一覧確認できます。シークレット警告や適用前の自動スナップショットにも対応。',
      },
      {
        icon: 'refresh',
        title: '適用してターミナルを同期',
        desc: '検証付きで書き込み（失敗時はロールバック）、Windows へ通知。開いているターミナル用の 1 行更新コマンドもコピーできます。',
      },
    ],
  },
  featuresHeading: '機能',
  featuresLead: '環境変数を安全に管理するために必要なものをひとまとめに。',
  features: [
    {
      icon: 'diff',
      title: '差分プレビュー',
      desc: 'ステージした変更はすべて、Apply をクリックする前に差分として表示されます。このレビューを経ずにレジストリへ反映されることはありません。',
    },
    {
      icon: 'key',
      title: 'シークレット検出',
      desc: '変数名のヒューリスティックと値のパターン照合で、GitHub、AWS、Anthropic、Stripe、npm など 35 種類以上のトークン形式を検出します。',
    },
    {
      icon: 'external-change',
      title: '外部変更の差分検出',
      desc: 'Envarly を開いている間に他プロセスがレジストリを変更した場合、差分を検出。項目ごとに受け入れる変更を選べます。',
    },
    {
      icon: 'snapshot',
      title: 'スナップショットとデモモード',
      desc: '環境変数全体の名前付きスナップショットを DPAPI で暗号化して保存。デモモードでは、実際のレジストリに触れずにサンプルデータで動作を確認できます。',
    },
  ],
  otherFeaturesHeading: 'そのほかの機能',
  otherFeatures: [
    {
      icon: 'path',
      title: '実用的な PATH エディター',
      desc: 'エントリの並べ替え、ライブの ✓ / ✗ 存在チェックによる検証、リスト表示とプレーンテキストの切り替え、キーボードでの行移動、フォルダ選択まで、すべてエディターを離れずに行えます。',
    },
    {
      icon: 'guidance',
      title: '環境変数の説明とガイド',
      desc: 'よく使われる環境変数には短い説明を表示し、パス内の解決できない %VAR% 参照も警告します。',
    },
    {
      icon: 'undo',
      title: 'ステージ前のローカル Undo',
      desc: '詳細パネルでステージする前に Ctrl+Z を複数段階使えます。ドラッグでの並べ替えとテキスト編集を別の Undo として扱います。',
    },
    {
      icon: 'progress',
      title: '適用の進捗とログ',
      desc: 'ステージした変更をレジストリに書き込む間、進捗バーと変数ごとのログで何が起きているか確認できます。',
    },
    {
      icon: 'transfer',
      title: 'インポート / エクスポート',
      desc: '.json と .reg 形式の読み書きに加えて、PowerShell、DSC、Ansible 向けの形式へエクスポートできます。書き込み前にプレビューできます。',
    },
    {
      icon: 'resize',
      title: 'パネルの幅を変更',
      desc: 'サイドバーとスナップショットパネルの幅をドラッグで調整できます。次回起動時も幅を記憶します。',
    },
    {
      icon: 'search',
      title: 'コマンドを調べる',
      desc: 'コマンドが見つからない理由を調査。実効PATHをコマンド名やexeパスで検索し、シャドーイングされた重複も検出します。',
    },
    {
      icon: 'terminal',
      title: 'コマンドライン操作',
      desc: 'スクリプトから環境変数を読み取り・エクスポート・編集できます。変更用コマンドは既定ではドライランになり、--apply で書き込みます。',
    },
    {
      icon: 'refresh',
      title: '開いているターミナルを更新',
      desc: '適用後に表示される 1 行のコマンドを実行すると、開いている PowerShell・Git Bash・cmd を再起動せずに最新にできます。古い値のままのアプリは「実行中のプロセス」画面で確認できます。',
    },
    {
      icon: 'profile',
      title: 'ターミナル用プロファイル',
      desc: 'JDK の切り替えやプロキシの ON/OFF など、変数のセットを 1 つのターミナルだけで切り替え、コマンド 1 つで元に戻せます。設定は TOML ファイルで、レジストリには書き込みません。',
    },
  ],
  comparison: {
    heading: 'Windows 標準エディターとの比較',
    lead: 'ちょっとした変更なら標準画面でも足りますが、PATH の整理ややり直しが必要な場面で差が出ます。',
    columns: {
      capability: '機能・観点',
      windows: 'Windows 標準',
      envarly: 'Envarly',
    },
    rows: [
      {
        capability: '書き込み前の差分確認',
        windows: 'OK で即時反映（差分表示なし）',
        windowsState: 'none',
        envarly: '編集・インポート・復元すべてを差分モーダルで事前確認',
      },
      {
        capability: 'PATH 編集と検証',
        windows: '単純な一覧のみ（存在確認・ドラッグなし）',
        windowsState: 'partial',
        envarly: 'ドラッグ/キーボード並べ替え、ライブ ✓/✗ 検証、フォルダ選択、%VAR% チェック',
      },
      {
        capability: 'バックアップとやり直し',
        windows: '手動エクスポートのみ',
        windowsState: 'none',
        envarly: 'DPAPI 暗号化スナップショット（適用前の自動保存付き）＆多段階 Undo',
      },
      {
        capability: 'シークレット保護',
        windows: '検出・マスク機能なし',
        windowsState: 'none',
        envarly: '35 種以上のトークン形式を検出し、エクスポート前に警告',
      },
      {
        capability: '環境診断・コマンド調査',
        windows: 'なし',
        windowsState: 'none',
        envarly: 'REG_SZ 誤設定・壊れた参照・重複 PATH・コマンドのシャドーイングを検出',
      },
      {
        capability: '開いているターミナルとアプリ',
        windows: '手動で再起動するしかない',
        windowsState: 'none',
        envarly: '1 行の shell-sync コマンド＆「実行中のプロセス」差分確認',
      },
      {
        capability: 'CLI と自動化',
        windows: 'setx は 1024 文字制限・ドライランなし',
        windowsState: 'partial',
        envarly: '既定ドライラン（--apply で反映）、path / doctor / profile / snapshot 対応',
      },
    ],
  },
  cli: {
    badge: '同一バイナリ · GUI ＆ CLI',
    heading: 'ターミナルやスクリプトからも、そのまま安全に',
    lead: '同じ envarly.exe に引数を渡すだけで、PATH 整理・開いているシェルの同期・プロファイル切替・環境診断を実行できます。変更系コマンドは既定でドライランです。',
    dryRunPill: '既定ドライラン · --apply で反映',
    tabs: [
      {
        id: 'path',
        label: 'PATH 整理',
        summary: '存在しないパスや重複を事前確認し、安全な追加やコマンド解決先のチェックを行えます。',
        code: [
          '# ドライラン: 存在しないパスと重複エントリをプレビュー',
          'envarly path clean',
          '',
          '# 同等のエントリが無い場合だけフォルダを追加',
          'envarly path add C:\\tools --scope user --apply',
          '',
          '# 実際に実行される node.exe とシャドーイングされた候補を確認',
          'envarly check node',
        ].join('\n'),
      },
      {
        id: 'sync',
        label: 'シェル同期・調査',
        summary: '開いているターミナルを再起動せずに最新化したり、実行中アプリに残っている古い値を調べたりできます。',
        code: [
          '# 開いている PowerShell をその場で最新化',
          'envarly shell-sync --shell pwsh | Out-String | Invoke-Expression',
          '',
          '# Git Bash の場合',
          'eval "$(envarly shell-sync --shell bash)"',
          '',
          '# 実行中のプロセスが古い値のまま持っている変数を確認',
          'envarly process list code',
          'envarly process diff 12345',
        ].join('\n'),
      },
      {
        id: 'profiles',
        label: 'プロファイル切替',
        summary: 'JDK バージョンやプロキシ設定などを、TOML ファイルから 1 つのターミナル内だけで切り替え。レジストリは一切変更しません。',
        code: [
          '# 現在の環境変数から TOML プロファイルを作成',
          'envarly profile new java21 --from JAVA_HOME',
          '',
          '# このターミナルだけに適用（レジストリには書き込まない）',
          'envarly profile use java21 --shell pwsh | Out-String | Invoke-Expression',
          '',
          '# 元の環境へワンコマンドで戻す',
          'envarly profile off --shell pwsh | Out-String | Invoke-Expression',
        ].join('\n'),
      },
      {
        id: 'doctor',
        label: '診断・スナップショット',
        summary: 'GUI と同じ環境診断をスクリプトから実行したり、.env 取り込みや暗号化スナップショットの差分確認・復元を行えます。',
        code: [
          '# GUI と同じ診断を実行（問題があれば終了コード 2）',
          'envarly doctor',
          '',
          '# .env の取り込み差分をプレビュー（書き込み時は --apply を追加）',
          'envarly import .env --format dotenv --scope user',
          '',
          '# 最新の暗号化スナップショットとの差分確認・復元',
          'envarly snapshot diff latest',
          'envarly snapshot restore latest --apply',
        ].join('\n'),
      },
    ],
    note: 'テキスト出力では検出されたシークレットを既定でマスクします（表示する場合は --show-secrets）。',
    docsLink: 'CLI リファレンスを見る →',
  },
  cta: {
    heading: 'Windows の環境変数編集を、もっと安全に。',
    lead: '無料・オープンソース・テレメトリなし。WinGet または GitHub Releases のインストーラー / MSI / ポータブル ZIP からすぐに始められます。',
  },
  audience: {
    heading: '誰のためのアプリ？',
    paragraphs: [
      'Envarly は、Windows 10 / 11 で User / System 環境変数をよく編集する開発者やパワーユーザー向けです。標準の Windows 設定画面より安全で、見通しよく扱える代替手段を目指しています。',
      '散らかった PATH 変数の整理、環境変数に保存された API キーのローテーション、チームの .env ベースラインの取り込み、インストール失敗後のスナップショット復元まで。レジストリに書き込む前に、変更内容をしっかり確認できます。',
    ],
  },
  stack: {
    label: 'Built with',
    items: ['Tauri v2', 'React 19', 'TypeScript', 'Hozo', 'Tailwind CSS v4', 'Rust'],
  },
  privacyNote: 'アプリ本体にテレメトリはありません — 唯一の通信は GitHub への日次バージョンチェックだけです。(この Web サイトはアクセス解析を使っていますが、アプリ本体は使っていません。)',
  footer: {
    copyright: '© 2026 Envarly · MIT License',
    releases: 'リリース',
    license: 'ライセンス',
    breadcrumb: 'パンくずリスト',
  },
};

export const zhCNCopy: LandingCopy = {
  faq: {
    heading: '常见问题',
    items: [
      {
        id: 'windows-editor',
        question: 'Envarly 与 Windows 自带的环境变量编辑器有什么区别？',
        answer: 'Envarly 可以暂存多个环境变量的更改，并在应用前集中查看差异。它还提供支持文件夹选择和路径检查的 PATH 列表编辑器、敏感信息检测以及加密快照。',
      },
      {
        id: 'path',
        question: '可以向 PATH 添加文件夹并调整顺序吗？',
        answer: '可以。在 PATH 列表编辑器中输入路径或选择文件夹，然后拖动条目调整顺序。也可以用上下方向键切换行，用 Alt + 上下方向键排序。暂存编辑后，先查看差异再应用。',
      },
      {
        id: 'preview',
        question: '保存前可以查看环境变量的更改内容吗？',
        answer: '可以。编辑和暂存不会写入注册表。应用对话框会集中显示新增、修改和删除，包括更改前后的值以及 PATH 条目的差异。只有确认应用后才会写入暂存的更改。',
      },
      {
        id: 'snapshots',
        question: '可以备份环境变量并恢复到之前的状态吗？',
        answer: '可以。您可以保存命名快照，应用内应用更改前也会自动保存快照。恢复时会暂存差异供您检查，包括删除快照创建后新增的变量。快照使用 Windows DPAPI 加密，只能由同一台电脑上的同一个 Windows 账户解密，不能用作跨电脑迁移的备份。',
      },
      {
        id: 'admin',
        question: '没有管理员权限也能使用 Envarly 吗？',
        answer: '可以。无需管理员权限即可查看用户和系统变量，并编辑自己的用户变量。修改系统变量或编辑其他账户需要管理员权限。必要时可以从应用中以管理员身份重新启动。',
      },
      {
        id: 'terminal',
        question: '为什么修改后的环境变量没有在终端中生效？',
        answer: '已经运行的进程保留自己的环境变量。Envarly 会在应用更改后通知 Windows，因此之后从开始菜单或资源管理器启动的应用会看到新值，但无法替换现有 shell 的环境。应用后，Envarly 会显示一行命令（envarly shell-sync），可就地刷新已打开的 PowerShell、Git Bash 或 cmd。对于其他应用，可在“正在运行的进程”窗口中查看哪些变量仍是旧值，然后重新启动该应用或启动它的编辑器。',
      },
      {
        id: 'cli',
        question: '可以从命令行或脚本使用 Envarly 吗？',
        answer: '可以。get、list、export、doctor 和 check 用于读取，set、delete、import、path 和 snapshot restore 用于修改。修改命令默认为试运行，只有添加 --apply 才会写入注册表。shell-sync 刷新已打开的终端，process diff 将正在运行的应用与注册表比较，profile 在单个终端中切换一组变量。运行 envarly --help 可查看命令和选项。',
      },
    ],
    cliSetup: '请在终端中运行。通过应用将 Envarly 安装目录添加到 PATH，或使用 envarly.exe 的完整路径。',
    cliDocs: 'CLI 用法和示例',
  },
  lang: 'zh-CN',
  title: 'Envarly — Windows 环境变量管理器',
  description: '每一处更改在写入注册表前都会先以差异形式预览。安全的 PATH 编辑、敏感信息检测、加密快照。免费开源，适用于 Windows 10/11。',
  ogDescription: '每一处更改在写入注册表前都会先以差异形式预览。安全的 PATH 编辑、敏感信息检测、加密快照。免费开源，适用于 Windows 10/11。',
  canonicalPath: '/envarly/zh-cn/',
  nav: {
    features: '功能',
    cli: 'CLI',
    faq: '常见问题',
    download: '下载',
  },
  hero: {
    eyebrow: `Windows 环境变量管理器 · v${VERSION}`,
    headline: '写入注册表前，先看清每一处差异。',
    lead: '编辑、审计并保护你的 Windows 环境变量。应用前预览每一处更改，通过文件夹选择器整理 PATH 条目，让每一次注册表写入都清晰可控。',
    download: `下载 Windows 版 v${VERSION}`,
    github: '在 GitHub 上查看 →',
    trust: [
      { icon: 'shield-check', label: '零遥测' },
      { icon: 'lock', label: 'DPAPI 加密快照' },
      { icon: 'code', label: 'MIT 开源' },
      { icon: 'windows', label: 'Windows 10 / 11' },
    ],
  },
  install: {
    label: '或使用 WinGet 安装：',
    copy: '复制',
    copied: '已复制！',
  },
  screenshots: {
    videoAlt: 'Envarly — 简短演示：修复失效的 PATH 条目，并在应用前查看更改内容',
    pathEditorAlt: 'Envarly — 带逐项校验和暂存更改的 PATH 编辑器',
    applyModalAlt: 'Envarly — 显示 PATH 条目完整差异的应用确认弹窗',
    videoLabel: '演示视频',
    firstLabel: '截图 1',
    secondLabel: '截图 2',
    prevLabel: '上一张截图',
    nextLabel: '下一张截图',
    tabs: ['演示视频', 'PATH 编辑器', '差异预览'],
    captions: [
      '修复失效的 PATH 条目、暂存修改，并在应用前查看差异。',
      '实时校验每个 PATH 条目，支持拖动排序和直接选择文件夹。',
      '写入前在一个差异弹窗中统一审阅所有新增、修改和删除。',
    ],
  },
  workflow: {
    heading: '安全的三步流程',
    lead: '所有修改都先经过本地暂存，避免误操作直接破坏 Windows 注册表。',
    steps: [
      {
        icon: 'pencil',
        title: '暂存修改',
        desc: '编辑变量、拖动排序 PATH 或导入 .json / .reg / .env 文件，更改先保留在本地暂存区并支持多步撤销。',
      },
      {
        icon: 'diff',
        title: '统一审阅差异',
        desc: '点击 Apply 即可集中查看新增、修改、删除及 PATH 逐项差异，同时附带敏感信息提醒与应用前自动快照。',
      },
      {
        icon: 'refresh',
        title: '应用并同步终端',
        desc: '写入并校验（失败自动回滚）、通知 Windows，并可复制一行 shell-sync 命令刷新已打开的终端。',
      },
    ],
  },
  featuresHeading: '功能',
  featuresLead: '安全管理环境变量所需的一切。',
  features: [
    {
      icon: 'diff',
      title: '差异预览',
      desc: '每一处已暂存的更改，在点击 Apply 之前都会以差异形式展示 — 不经过这一步审阅，任何内容都不会写入注册表。',
    },
    {
      icon: 'key',
      title: '敏感信息检测',
      desc: '基于名称的启发式规则和值模式匹配，覆盖 35+ 种令牌格式 — 包括 GitHub、AWS、Anthropic、Stripe、npm 等。',
    },
    {
      icon: 'external-change',
      title: '外部更改检测',
      desc: 'Envarly 运行期间，检测其他进程对注册表所做的更改，并显示差异，可逐项选择接受。',
    },
    {
      icon: 'snapshot',
      title: '快照与演示模式',
      desc: '保存完整环境变量的命名快照，使用 DPAPI 加密。演示模式会打开逼真的示例数据，方便截图和演示而不影响你的实际注册表。',
    },
  ],
  otherFeaturesHeading: '还包括',
  otherFeatures: [
    {
      icon: 'path',
      title: '实用的 PATH 编辑器',
      desc: '重新排序条目，通过实时的 ✓ / ✗ 存在性检查逐项校验，在列表和纯文本模式间切换，用键盘在行间移动，并直接选择文件夹 — 全程无需离开编辑器。',
    },
    {
      icon: 'guidance',
      title: '环境变量说明',
      desc: '为常见变量显示简短说明，并对路径条目中无法解析的 %VAR% 引用发出警告。',
    },
    {
      icon: 'undo',
      title: '暂存前的本地撤销',
      desc: '在详情面板中暂存前，可多步 Ctrl+Z 撤销。拖动排序与文本编辑是各自独立的撤销步骤。',
    },
    {
      icon: 'progress',
      title: '应用进度与日志',
      desc: '暂存的更改写入注册表期间，进度条和逐变量日志会准确展示发生了什么。',
    },
    {
      icon: 'transfer',
      title: '导入 / 导出',
      desc: '读写 .json 与 .reg 格式，还可导出为 PowerShell、DSC 及 Ansible 友好的文件格式。写入前均可预览。',
    },
    {
      icon: 'resize',
      title: '可调整面板宽度',
      desc: '拖动侧边栏和快照面板到你想要的宽度，重启后仍会记住。',
    },
    {
      icon: 'search',
      title: '检查命令',
      desc: '查明命令为何找不到 — 按名称或 exe 路径搜索有效 PATH，并标记被遮蔽的重复项。',
    },
    {
      icon: 'terminal',
      title: '命令行界面',
      desc: '通过脚本读取、导出和编辑环境变量。修改命令默认为试运行，需要 --apply 才会保存更改。',
    },
    {
      icon: 'refresh',
      title: '刷新已打开的终端',
      desc: '应用后复制一行命令，即可在不重启的情况下更新已打开的 PowerShell、Git Bash 或 cmd。“正在运行的进程”窗口会显示哪些应用仍使用旧值。',
    },
    {
      icon: 'profile',
      title: '终端配置文件',
      desc: '在单个终端中切换一组变量（例如 JDK 版本或代理开关），并用一条命令恢复。配置是普通的 TOML 文件，不会写入注册表。',
    },
  ],
  comparison: {
    heading: 'Windows 自带编辑器 vs. Envarly',
    lead: '临时改一个变量用系统对话框尚可，但整理 PATH、排查冲突或需要回退时，差距立刻显现。',
    columns: {
      capability: '能力项',
      windows: 'Windows 自带',
      envarly: 'Envarly',
    },
    rows: [
      {
        capability: '写入前预览差异',
        windows: '点击确定立即写入，无差异预览',
        windowsState: 'none',
        envarly: '每次编辑、导入与恢复前都以差异弹窗确认',
      },
      {
        capability: 'PATH 编辑与校验',
        windows: '普通列表，无存在性检查或拖动排序',
        windowsState: 'partial',
        envarly: '拖动/键盘排序、实时 ✓/✗ 校验、文件夹选择与 %VAR% 检查',
      },
      {
        capability: '备份与回退',
        windows: '仅能手动导出注册表',
        windowsState: 'none',
        envarly: 'DPAPI 加密快照（应用前自动备份）与多步撤销',
      },
      {
        capability: '敏感信息防护',
        windows: '无检测或遮蔽',
        windowsState: 'none',
        envarly: '识别 35+ 种令牌格式并在导出前提醒',
      },
      {
        capability: '环境诊断与命令排查',
        windows: '无内置工具',
        windowsState: 'none',
        envarly: '发现误用 REG_SZ、失效引用、重复 PATH 与被遮蔽的命令',
      },
      {
        capability: '刷新已打开的终端与进程',
        windows: '只能手动重启终端和应用',
        windowsState: 'none',
        envarly: '一行 shell-sync 命令及“正在运行的进程”差异视图',
      },
      {
        capability: 'CLI 与脚本自动化',
        windows: 'setx 有 1024 字符截断且无试运行',
        windowsState: 'partial',
        envarly: '默认试运行（--apply 写入），支持 path / doctor / profile / snapshot',
      },
    ],
  },
  cli: {
    badge: '同一可执行文件 · GUI 与 CLI',
    heading: '同样为终端与脚本而生',
    lead: '向同一个 envarly.exe 传入参数，即可完成 PATH 清理、已打开终端同步、配置文件切换与环境诊断。所有写入命令默认试运行。',
    dryRunPill: '默认试运行 · --apply 才写入',
    tabs: [
      {
        id: 'path',
        label: 'PATH 清理',
        summary: '预览失效或重复的 PATH 条目、安全追加目录，并排查实际命中的可执行文件。',
        code: [
          '# 试运行：预览不存在和重复的 PATH 条目',
          'envarly path clean',
          '',
          '# 仅在没有等效条目时追加目录',
          'envarly path add C:\\tools --scope user --apply',
          '',
          '# 查看实际运行的 node.exe 及被遮蔽的副本',
          'envarly check node',
        ].join('\n'),
      },
      {
        id: 'sync',
        label: '终端同步与排查',
        summary: '无需重启即可就地刷新已打开的终端，或对比运行中进程尚未更新的环境变量。',
        code: [
          '# 就地刷新当前 PowerShell 窗口',
          'envarly shell-sync --shell pwsh | Out-String | Invoke-Expression',
          '',
          '# Git Bash 中同样适用',
          'eval "$(envarly shell-sync --shell bash)"',
          '',
          '# 查看正在运行的进程中哪些变量仍是旧值',
          'envarly process list code',
          'envarly process diff 12345',
        ].join('\n'),
      },
      {
        id: 'profiles',
        label: '终端配置切换',
        summary: '通过纯 TOML 文件在单个终端中切换 JDK 版本或代理设置，完全不写入注册表。',
        code: [
          '# 基于现有变量创建 TOML 配置文件',
          'envarly profile new java21 --from JAVA_HOME',
          '',
          '# 仅作用于当前终端（不触碰注册表）',
          'envarly profile use java21 --shell pwsh | Out-String | Invoke-Expression',
          '',
          '# 一条命令恢复终端原有环境',
          'envarly profile off --shell pwsh | Out-String | Invoke-Expression',
        ].join('\n'),
      },
      {
        id: 'doctor',
        label: '诊断与快照',
        summary: '在脚本中运行完整环境诊断、预览 .env 导入差异，或对比并恢复加密快照。',
        code: [
          '# 运行与 GUI 相同的环境诊断（存在问题时返回码为 2）',
          'envarly doctor',
          '',
          '# 预览 .env 导入差异（确认后添加 --apply）',
          'envarly import .env --format dotenv --scope user',
          '',
          '# 对比或回滚到最新的加密快照',
          'envarly snapshot diff latest',
          'envarly snapshot restore latest --apply',
        ].join('\n'),
      },
    ],
    note: '文本输出默认遮蔽检测到的敏感信息（如需显示请添加 --show-secrets）。',
    docsLink: '查看完整 CLI 文档 →',
  },
  cta: {
    heading: '准备好更安全地管理 Windows 环境变量了吗？',
    lead: '免费、开源、离线优先。通过 WinGet 安装，或从 GitHub Releases 下载安装程序、MSI 或便携 ZIP。',
  },
  audience: {
    heading: '适合谁使用？',
    paragraphs: [
      'Envarly 专为经常在 Windows 10 / 11 上编辑用户和系统环境变量的开发者与高级用户打造 — 提供比内置 Windows 设置面板更安全、更直观的替代方案。',
      '无论是整理杂乱的 PATH 变量、轮换存储为环境变量的 API 密钥、导入团队的 .env 基线，还是在安装失败后恢复快照 — Envarly 都能让你在写入注册表之前，完全掌握每一处更改。',
    ],
  },
  stack: {
    label: 'Built with',
    items: ['Tauri v2', 'React 19', 'TypeScript', 'Hozo', 'Tailwind CSS v4', 'Rust'],
  },
  privacyNote: '应用本身不含任何遥测 — 唯一的网络请求是每天向 GitHub 检查新版本。（本网站使用网站访问分析，应用本身不使用。）',
  footer: {
    copyright: '© 2026 Envarly · MIT License',
    releases: '发行版',
    license: '许可证',
    breadcrumb: '面包屑导航',
  },
};

export const ruCopy: LandingCopy = {
  faq: {
    heading: 'Частые вопросы',
    items: [
      {
        id: 'windows-editor',
        question: 'Чем Envarly отличается от редактора переменных среды Windows?',
        answer: 'Envarly позволяет подготовить несколько изменений переменных среды и просмотреть их различия перед применением. Также доступны редактор PATH с выбором папок и проверкой путей, обнаружение секретов и зашифрованные снимки.',
      },
      {
        id: 'path',
        question: 'Можно ли добавлять папки в PATH и менять их порядок?',
        answer: 'Да. В редакторе списка PATH введите путь или выберите папку, затем перетаскивайте записи для изменения порядка. Стрелки переключают строки, а Alt + Вверх/Вниз меняет их порядок. Подготовьте изменения и проверьте различия перед применением.',
      },
      {
        id: 'preview',
        question: 'Можно ли проверить изменения переменных среды перед сохранением?',
        answer: 'Да. Редактирование и подготовка изменений не записывают данные в реестр. Диалог применения показывает добавления, изменения и удаления, включая старые и новые значения и различия записей PATH. Запись происходит только после подтверждения применения.',
      },
      {
        id: 'snapshots',
        question: 'Можно ли сохранить переменные среды и восстановить прежнее состояние?',
        answer: 'Да. Можно сохранить именованный снимок; перед применением изменений в приложении снимок создаётся автоматически. При восстановлении различия подготавливаются для проверки, включая удаление переменных, добавленных после создания снимка. Снимки зашифрованы Windows DPAPI: расшифровать их может только та же учётная запись Windows на том же ПК. Они не предназначены для переноса на другой компьютер.',
      },
      {
        id: 'admin',
        question: 'Можно ли пользоваться Envarly без прав администратора?',
        answer: 'Да. Без повышения прав можно просматривать пользовательские и системные переменные и редактировать свои пользовательские переменные. Для изменения системных переменных или работы с другой учётной записью нужны права администратора. Приложение можно перезапустить с повышением прав.',
      },
      {
        id: 'terminal',
        question: 'Почему изменённые переменные среды не появились в терминале?',
        answer: 'Уже запущенный процесс сохраняет собственное окружение. Envarly уведомляет Windows после применения изменений, поэтому приложения, запущенные затем из меню «Пуск» или Проводника, получают новые значения, но заменить окружение работающей оболочки нельзя. После применения Envarly показывает однострочную команду (envarly shell-sync), которая обновляет открытое окно PowerShell, Git Bash или cmd на месте. Для других приложений окно «Запущенные процессы» показывает, какие переменные устарели; перезапустите такие приложения или запустивший их редактор.',
      },
      {
        id: 'cli',
        question: 'Можно ли использовать Envarly из командной строки или скриптов?',
        answer: 'Да. Команды get, list, export, doctor и check читают данные, а set, delete, import, path и snapshot restore вносят изменения. По умолчанию команды изменения работают в пробном режиме и записывают в реестр только с флагом --apply. shell-sync обновляет открытый терминал, process diff сравнивает запущенное приложение с реестром, а profile переключает набор переменных в одном терминале. Команда envarly --help показывает доступные команды и параметры.',
      },
    ],
    cliSetup: 'Запускайте команды из терминала. Добавьте папку установки Envarly в PATH через приложение или укажите полный путь к envarly.exe.',
    cliDocs: 'Использование CLI и примеры',
  },
  lang: 'ru',
  title: 'Envarly — менеджер переменных окружения Windows',
  description: 'Каждое изменение показывается как diff перед записью в реестр. Безопасное редактирование PATH, обнаружение секретов, зашифрованные снимки. Бесплатно, с открытым исходным кодом, для Windows 10/11.',
  ogDescription: 'Каждое изменение показывается как diff перед записью в реестр. Безопасное редактирование PATH, обнаружение секретов, зашифрованные снимки. Бесплатно, с открытым исходным кодом, для Windows 10/11.',
  canonicalPath: '/envarly/ru/',
  nav: {
    features: 'Возможности',
    cli: 'CLI',
    faq: 'FAQ',
    download: 'Скачать',
  },
  hero: {
    eyebrow: `Менеджер переменных окружения Windows · v${VERSION}`,
    headline: 'Просматривайте каждое изменение до записи в реестр Windows.',
    lead: 'Редактируйте, проверяйте и защищайте переменные окружения Windows. Просматривайте каждое изменение перед применением, приводите PATH в порядок с помощью выбора папок и делайте каждую запись в реестр осознанной.',
    download: `Скачать v${VERSION} для Windows`,
    github: 'Смотреть на GitHub →',
    trust: [
      { icon: 'shield-check', label: 'Без телеметрии' },
      { icon: 'lock', label: 'Шифрование DPAPI' },
      { icon: 'code', label: 'Открытый код · MIT' },
      { icon: 'windows', label: 'Windows 10 / 11' },
    ],
  },
  install: {
    label: 'Или установите через WinGet:',
    copy: 'Копировать',
    copied: 'Скопировано!',
  },
  screenshots: {
    videoAlt: 'Envarly — короткая демонстрация: исправление неработающей записи PATH и просмотр изменения перед применением',
    pathEditorAlt: 'Envarly — редактор PATH с проверкой каждой записи и изменениями в очереди',
    applyModalAlt: 'Envarly — окно подтверждения применения с полным просмотром различий для записей PATH',
    videoLabel: 'Видео с демонстрацией',
    firstLabel: 'Скриншот 1',
    secondLabel: 'Скриншот 2',
    prevLabel: 'Предыдущий скриншот',
    nextLabel: 'Следующий скриншот',
    tabs: ['Демонстрация', 'Редактор PATH', 'Просмотр diff'],
    captions: [
      'Исправьте сломанную запись PATH, добавьте в очередь и проверьте diff перед применением.',
      'Проверяйте каждую запись PATH, перетаскивайте строки и выбирайте папки на месте.',
      'Просмотрите все добавления, изменения и удаления в одном окне перед записью.',
    ],
  },
  workflow: {
    heading: 'Как это работает',
    lead: 'Каждая правка проходит три шага подготовки, поэтому реестр Windows не меняется случайно.',
    steps: [
      {
        icon: 'pencil',
        title: 'Подготовьте правки',
        desc: 'Редактируйте переменные, перетаскивайте записи PATH или импортируйте .json, .reg и .env — всё остаётся локально с отменой.',
      },
      {
        icon: 'diff',
        title: 'Проверьте общий diff',
        desc: 'В окне Apply видны все добавления, правки, удаления и изменения PATH, а также предупреждения о секретах и автоснимок.',
      },
      {
        icon: 'refresh',
        title: 'Примените и обновите шелл',
        desc: 'Запись с проверкой и откатом при сбое, уведомление Windows и однострочная команда shell-sync для открытых терминалов.',
      },
    ],
  },
  featuresHeading: 'Возможности',
  featuresLead: 'Всё необходимое для безопасного управления переменными окружения.',
  features: [
    {
      icon: 'diff',
      title: 'Предпросмотр diff',
      desc: 'Каждое отложенное изменение показывается как diff перед нажатием Apply — ничего не попадает в реестр, минуя этот просмотр.',
    },
    {
      icon: 'key',
      title: 'Обнаружение секретов',
      desc: 'Эвристика по именам и сопоставление по шаблонам значений для более чем 35 форматов токенов — GitHub, AWS, Anthropic, Stripe, npm и другие.',
    },
    {
      icon: 'external-change',
      title: 'Обнаружение внешних изменений',
      desc: 'Обнаруживает изменения реестра, сделанные другими процессами, пока Envarly открыт. Показывает различия с выборочным применением по каждой записи.',
    },
    {
      icon: 'snapshot',
      title: 'Снимки и демо-режим',
      desc: 'Сохраняйте именованные снимки всего окружения, зашифрованные через DPAPI. Демо-режим открывает реалистичные тестовые данные для скриншотов и демонстраций, не затрагивая реестр.',
    },
  ],
  otherFeaturesHeading: 'Также включено',
  otherFeatures: [
    {
      icon: 'path',
      title: 'Удобный редактор PATH',
      desc: 'Меняйте порядок записей, проверяйте каждую в реальном времени (✓ / ✗ на существование), переключайтесь между списком и обычным текстом, перемещайтесь по строкам с клавиатуры и выбирайте папки — всё, не покидая редактор.',
    },
    {
      icon: 'guidance',
      title: 'Подсказки по переменным',
      desc: 'Показывает краткие описания для известных переменных и предупреждает о неразрешимых ссылках %VAR% в записях пути.',
    },
    {
      icon: 'undo',
      title: 'Локальная отмена до постановки в очередь',
      desc: 'Многошаговый Ctrl+Z в панели деталей до постановки в очередь. Перетаскивание и редактирование текста — отдельные шаги отмены.',
    },
    {
      icon: 'progress',
      title: 'Прогресс применения и журнал',
      desc: 'Индикатор прогресса и журнал по каждой переменной точно показывают, что происходит при записи изменений из очереди в реестр.',
    },
    {
      icon: 'transfer',
      title: 'Импорт / Экспорт',
      desc: 'Чтение и запись форматов .json и .reg, а также экспорт в файлы, совместимые с PowerShell, DSC и Ansible. Предпросмотр перед любой записью.',
    },
    {
      icon: 'resize',
      title: 'Изменяемые панели',
      desc: 'Перетащите боковую панель и панель снимков на нужную ширину. Размеры сохраняются между перезапусками.',
    },
    {
      icon: 'search',
      title: 'Проверка команды',
      desc: 'Узнайте, почему команда не найдена — поиск по эффективному PATH по имени или пути к exe-файлу с выявлением перекрытых дублей.',
    },
    {
      icon: 'terminal',
      title: 'Командная строка',
      desc: 'Читайте, экспортируйте и редактируйте переменные из скриптов. Команды изменения по умолчанию работают в пробном режиме; для записи нужен --apply.',
    },
    {
      icon: 'refresh',
      title: 'Обновление открытых терминалов',
      desc: 'После применения скопируйте однострочную команду, и открытое окно PowerShell, Git Bash или cmd обновится без перезапуска. Окно «Запущенные процессы» показывает, у каких приложений остались старые значения.',
    },
    {
      icon: 'profile',
      title: 'Профили терминала',
      desc: 'Переключайте набор переменных в одном терминале, например версию JDK или прокси, из обычного TOML-файла и возвращайте всё одной командой. В реестр ничего не записывается.',
    },
  ],
  comparison: {
    heading: 'Стандартный редактор Windows и Envarly',
    lead: 'Встроенного окна хватает для разовой правки, пока опечатка не сломает PATH или не удалит нужный ключ без возврата.',
    columns: {
      capability: 'Возможность',
      windows: 'Редактор Windows',
      envarly: 'Envarly',
    },
    rows: [
      {
        capability: 'Просмотр diff до записи',
        windows: 'Записывает сразу по OK без diff',
        windowsState: 'none',
        envarly: 'Окно diff перед каждой правкой, импортом и восстановлением',
      },
      {
        capability: 'Редактор и проверка PATH',
        windows: 'Обычный список без проверки и перетаскивания',
        windowsState: 'partial',
        envarly: 'Перетаскивание и клавиатура, проверка ✓/✗, выбор папок и %VAR%',
      },
      {
        capability: 'Резервные копии и откат',
        windows: 'Только ручной экспорт реестра',
        windowsState: 'none',
        envarly: 'Снимки с шифрованием DPAPI (авто перед записью) и многошаговый Ctrl+Z',
      },
      {
        capability: 'Защита секретов',
        windows: 'Нет обнаружения и маскирования',
        windowsState: 'none',
        envarly: 'Находит 35+ форматов токенов и предупреждает перед экспортом',
      },
      {
        capability: 'Диагностика и поиск команд',
        windows: 'Отсутствует',
        windowsState: 'none',
        envarly: 'Выявляет неверный REG_SZ, битые ссылки, дубли и перекрытые команды',
      },
      {
        capability: 'Открытые терминалы и процессы',
        windows: 'Нужен ручной перезапуск приложений',
        windowsState: 'none',
        envarly: 'Команда shell-sync и окно сравнения «Запущенные процессы»',
      },
      {
        capability: 'CLI и скрипты',
        windows: 'setx обрезает на 1024 символах, без пробного запуска',
        windowsState: 'partial',
        envarly: 'Пробный режим по умолчанию (--apply), path, doctor, profile и snapshot',
      },
    ],
  },
  cli: {
    badge: 'Один файл · GUI и CLI',
    heading: 'Удобно и из терминала, и в скриптах',
    lead: 'Тот же envarly.exe с аргументами очищает PATH, обновляет открытые шеллы, переключает профили и запускает диагностику. Все команды записи по умолчанию работают в пробном режиме.',
    dryRunPill: 'пробный режим · --apply для записи',
    tabs: [
      {
        id: 'path',
        label: 'Очистка PATH',
        summary: 'Предпросмотр битых и дублирующихся записей PATH, безопасное добавление каталогов и проверка запускаемого exe.',
        code: [
          '# Пробный запуск: показать отсутствующие и дублирующиеся записи PATH',
          'envarly path clean',
          '',
          '# Добавить каталог, только если эквивалентной записи ещё нет',
          'envarly path add C:\\tools --scope user --apply',
          '',
          '# Узнать, какой node.exe запускается и какие копии перекрыты',
          'envarly check node',
        ].join('\n'),
      },
      {
        id: 'sync',
        label: 'Синхронизация и процессы',
        summary: 'Обновите открытый терминал на месте без перезапуска или проверьте устаревшие переменные в запущенном приложении.',
        code: [
          '# Обновить текущее окно PowerShell на месте',
          'envarly shell-sync --shell pwsh | Out-String | Invoke-Expression',
          '',
          '# То же самое в Git Bash',
          'eval "$(envarly shell-sync --shell bash)"',
          '',
          '# Проверить, какие переменные устарели у запущенного процесса',
          'envarly process list code',
          'envarly process diff 12345',
        ].join('\n'),
      },
      {
        id: 'profiles',
        label: 'Профили терминала',
        summary: 'Переключайте набор переменных (версию JDK или прокси) в одном терминале из TOML-файла — без записи в реестр.',
        code: [
          '# Создать TOML-профиль на основе текущих переменных',
          'envarly profile new java21 --from JAVA_HOME',
          '',
          '# Применить только к текущему терминалу (реестр не меняется)',
          'envarly profile use java21 --shell pwsh | Out-String | Invoke-Expression',
          '',
          '# Вернуть прежнее окружение терминала одной командой',
          'envarly profile off --shell pwsh | Out-String | Invoke-Expression',
        ].join('\n'),
      },
      {
        id: 'doctor',
        label: 'Диагностика и снимки',
        summary: 'Запускайте диагностику окружения из скриптов, проверяйте импорт .env или откатывайте зашифрованные снимки.',
        code: [
          '# Диагностика как в GUI (код выхода 2 при наличии проблем)',
          'envarly doctor',
          '',
          '# Предпросмотр импорта .env (добавьте --apply для записи)',
          'envarly import .env --format dotenv --scope user',
          '',
          '# Сравнить или откатиться к последнему зашифрованному снимку',
          'envarly snapshot diff latest',
          'envarly snapshot restore latest --apply',
        ].join('\n'),
      },
    ],
    note: 'Текстовый вывод по умолчанию маскирует найденные секреты (флаг --show-secrets отключает маскирование).',
    docsLink: 'Полный справочник CLI →',
  },
  cta: {
    heading: 'Готовы к безопасному управлению переменными Windows?',
    lead: 'Бесплатно, с открытым кодом и без телеметрии. Установите через WinGet или скачайте установщик, MSI или портативный ZIP с GitHub Releases.',
  },
  audience: {
    heading: 'Для кого это?',
    paragraphs: [
      'Envarly создан для разработчиков и опытных пользователей Windows 10 и 11, которые часто редактируют пользовательские и системные переменные окружения — и хотят более безопасную и наглядную альтернативу встроенной панели настроек Windows.',
      'Приводите ли вы в порядок захламлённую переменную PATH, ротируете API-ключи, хранящиеся как переменные окружения, импортируете базовый .env команды или восстанавливаете снимок после неудачной установки — Envarly даёт полную видимость до того, как что-либо будет записано в реестр.',
    ],
  },
  stack: {
    label: 'Built with',
    items: ['Tauri v2', 'React 19', 'TypeScript', 'Hozo', 'Tailwind CSS v4', 'Rust'],
  },
  privacyNote: 'В приложении нет телеметрии — единственный сетевой запрос — ежедневная проверка новой версии на GitHub. (Этот сайт использует веб-аналитику, само приложение — нет.)',
  footer: {
    copyright: '© 2026 Envarly · MIT License',
    releases: 'Релизы',
    license: 'Лицензия',
    breadcrumb: 'Навигационная цепочка',
  },
};

export const koCopy: LandingCopy = {
  faq: {
    heading: '자주 묻는 질문',
    items: [
      {
        id: 'windows-editor',
        question: 'Envarly는 Windows 기본 환경 변수 편집기와 무엇이 다른가요?',
        answer: 'Envarly는 여러 환경 변수의 변경 사항을 스테이징하고 적용 전에 차이를 한 번에 확인할 수 있습니다. 폴더 선택과 경로 확인을 지원하는 PATH 목록 편집기, 비밀 정보 탐지, 암호화된 스냅샷도 제공합니다.',
      },
      {
        id: 'path',
        question: 'PATH에 폴더를 추가하거나 순서를 바꿀 수 있나요?',
        answer: '네. PATH 목록 편집기에서 경로를 입력하거나 폴더를 선택하고, 항목을 드래그하여 순서를 바꿀 수 있습니다. 위아래 방향키로 행을 이동하고 Alt + 위/아래로 순서를 변경할 수도 있습니다. 편집 내용을 스테이징한 뒤 차이를 확인하고 적용합니다.',
      },
      {
        id: 'preview',
        question: '환경 변수 변경 내용을 저장 전에 확인할 수 있나요?',
        answer: '네. 편집하거나 스테이징하는 단계에서는 레지스트리에 쓰지 않습니다. 적용 대화 상자에서 추가, 변경, 삭제를 한 번에 확인하며 변경 전후의 값과 PATH 항목별 차이도 볼 수 있습니다. 적용을 확정할 때만 스테이징한 변경 사항을 기록합니다.',
      },
      {
        id: 'snapshots',
        question: '환경 변수를 백업하고 이전 상태로 복원할 수 있나요?',
        answer: '네. 이름을 지정한 스냅샷을 저장할 수 있으며 앱에서 변경 사항을 적용하기 전에도 자동으로 저장됩니다. 복원 시 차이가 스테이징되며, 스냅샷 이후 추가된 변수의 삭제도 확인할 수 있습니다. 스냅샷은 Windows DPAPI로 암호화되어 같은 PC의 같은 Windows 계정에서만 복호화할 수 있습니다. 다른 PC로 옮기는 용도의 백업은 아닙니다.',
      },
      {
        id: 'admin',
        question: '관리자 권한 없이도 사용할 수 있나요?',
        answer: '네. 관리자 권한 없이 사용자 및 시스템 변수를 보고 자신의 사용자 변수를 편집할 수 있습니다. 시스템 변수를 변경하거나 다른 계정을 편집하려면 관리자 권한이 필요합니다. 필요할 때 앱에서 관리자 권한으로 다시 시작할 수 있습니다.',
      },
      {
        id: 'terminal',
        question: '변경한 환경 변수가 터미널에 반영되지 않는 이유는 무엇인가요?',
        answer: '이미 실행 중인 프로세스는 자신의 환경을 유지하기 때문입니다. Envarly는 적용 후 Windows에 변경을 알리므로 이후 시작 메뉴나 파일 탐색기에서 실행한 앱에는 새 값이 반영되지만, 실행 중인 셸의 환경을 바꿀 수는 없습니다. 적용 후 표시되는 한 줄 명령(envarly shell-sync)을 실행하면 열려 있는 PowerShell, Git Bash, cmd를 그 자리에서 최신 상태로 만들 수 있습니다. 다른 앱은 \'실행 중인 프로세스\' 창에서 이전 값이 남은 변수를 확인한 뒤, 해당 앱이나 앱을 실행한 편집기를 다시 시작하세요.',
      },
      {
        id: 'cli',
        question: '명령줄이나 스크립트에서 Envarly를 사용할 수 있나요?',
        answer: '네. get, list, export, doctor, check는 읽기에, set, delete, import, path, snapshot restore는 변경에 사용합니다. 변경 명령은 기본적으로 미리 실행만 하며 --apply를 추가할 때만 레지스트리에 기록합니다. shell-sync는 열려 있는 터미널을 최신 상태로 만들고, process diff는 실행 중인 앱을 레지스트리와 비교하며, profile은 하나의 터미널에서 변수 묶음을 전환합니다. envarly --help로 명령과 옵션을 확인할 수 있습니다.',
      },
    ],
    cliSetup: '터미널에서 실행하세요. 앱에서 Envarly 설치 폴더를 PATH에 추가하거나 envarly.exe의 전체 경로를 지정하세요.',
    cliDocs: 'CLI 사용법과 예제',
  },
  lang: 'ko',
  title: 'Envarly — Windows 환경 변수 관리자',
  description: '모든 변경 사항은 레지스트리에 기록되기 전에 diff로 미리 확인할 수 있습니다. 안전한 PATH 편집, 민감 정보 감지, 암호화된 스냅샷. Windows 10/11용 무료 오픈소스 GUI.',
  ogDescription: '모든 변경 사항은 레지스트리에 기록되기 전에 diff로 미리 확인할 수 있습니다. 안전한 PATH 편집, 민감 정보 감지, 암호화된 스냅샷. Windows 10/11용 무료 오픈소스 GUI.',
  canonicalPath: '/envarly/ko/',
  nav: {
    features: '기능',
    cli: 'CLI',
    faq: 'FAQ',
    download: '다운로드',
  },
  hero: {
    eyebrow: `Windows 환경 변수 관리자 · v${VERSION}`,
    headline: '레지스트리에 쓰기 전, 모든 변경을 diff로 먼저 확인하세요.',
    lead: 'Windows 환경 변수를 편집, 점검, 보호하세요. 적용 전 모든 변경 사항을 미리 보고, 폴더 선택 기능으로 PATH 항목을 정리하며, 레지스트리에 쓰는 모든 내용을 의도한 대로 유지할 수 있습니다.',
    download: `Windows용 v${VERSION} 다운로드`,
    github: 'GitHub에서 보기 →',
    trust: [
      { icon: 'shield-check', label: '텔레메트리 없음' },
      { icon: 'lock', label: 'DPAPI 암호화 스냅샷' },
      { icon: 'code', label: 'MIT 오픈 소스' },
      { icon: 'windows', label: 'Windows 10 / 11' },
    ],
  },
  install: {
    label: '또는 WinGet으로 설치:',
    copy: '복사',
    copied: '복사됨!',
  },
  screenshots: {
    videoAlt: 'Envarly — 짧은 둘러보기: 손상된 PATH 항목을 수정하고 적용 전에 변경 사항을 검토합니다',
    pathEditorAlt: 'Envarly — 항목별 검증과 스테이징된 변경 사항을 보여주는 PATH 편집기',
    applyModalAlt: 'Envarly — PATH 항목의 전체 차이를 보여주는 적용 확인 모달',
    videoLabel: '둘러보기 영상',
    firstLabel: '스크린샷 1',
    secondLabel: '스크린샷 2',
    prevLabel: '이전 스크린샷',
    nextLabel: '다음 스크린샷',
    tabs: ['둘러보기', 'PATH 편집기', '적용 전 diff 확인'],
    captions: [
      '손상된 PATH 항목을 고쳐 스테이징하고, 적용 전에 diff를 검토하는 흐름입니다.',
      '각 PATH 항목의 존재 여부를 실시간 확인하고, 드래그 정렬과 폴더 선택을 한 곳에서 처리합니다.',
      '기록 전에 추가·변경·삭제를 하나의 diff 대화 상자에서 함께 검토합니다.',
    ],
  },
  workflow: {
    heading: '안전한 3단계 워크플로',
    lead: '모든 수정이 로컬 스테이징을 거치므로 Windows 레지스트리가 실수로 바뀌는 일을 막아 줍니다.',
    steps: [
      {
        icon: 'pencil',
        title: '변경 사항 스테이징',
        desc: '변수 편집, PATH 순서 변경, .json / .reg / .env 가져오기를 해도 먼저 로컬 스테이징 영역에만 쌓입니다.',
      },
      {
        icon: 'diff',
        title: '전체 diff 검토',
        desc: '적용 창에서 추가·수정·삭제와 PATH 항목별 차이를 한눈에 검토하며, 민감 정보 경고와 적용 전 자동 스냅샷을 제공합니다.',
      },
      {
        icon: 'refresh',
        title: '적용 및 터미널 동기화',
        desc: '검증과 실패 시 롤백을 거쳐 기록하고 Windows에 알립니다. 열려 있는 터미널용 한 줄 shell-sync 명령도 바로 복사할 수 있습니다.',
      },
    ],
  },
  featuresHeading: '기능',
  featuresLead: '환경 변수를 안전하게 관리하는 데 필요한 모든 것.',
  features: [
    {
      icon: 'diff',
      title: 'Diff 미리보기',
      desc: '스테이징된 모든 변경 사항은 Apply를 누르기 전에 diff로 표시됩니다. 이 검토를 거치지 않고는 어떤 것도 레지스트리에 반영되지 않습니다.',
    },
    {
      icon: 'key',
      title: '민감 정보 감지',
      desc: '이름 기반 휴리스틱과 값 패턴 매칭으로 GitHub, AWS, Anthropic, Stripe, npm 등 35개 이상의 토큰 형식을 감지합니다.',
    },
    {
      icon: 'external-change',
      title: '외부 변경 감지',
      desc: 'Envarly가 열려 있는 동안 다른 프로세스가 만든 레지스트리 변경을 감지합니다. 항목별로 선택하여 적용할 수 있는 차이를 보여줍니다.',
    },
    {
      icon: 'snapshot',
      title: '스냅샷 및 데모 모드',
      desc: '전체 환경의 이름 있는 스냅샷을 DPAPI로 암호화하여 저장합니다. 데모 모드는 실제 레지스트리를 건드리지 않고 스크린샷과 시연을 위한 사실적인 샘플 데이터를 엽니다.',
    },
  ],
  otherFeaturesHeading: '이 외에도',
  otherFeatures: [
    {
      icon: 'path',
      title: '실용적인 PATH 편집기',
      desc: '항목 순서 변경, 실시간 ✓ / ✗ 존재 여부 검사로 항목별 검증, 목록과 일반 텍스트 전환, 키보드로 행 이동, 폴더 선택까지 — 편집기를 벗어나지 않고 모두 할 수 있습니다.',
    },
    {
      icon: 'guidance',
      title: '환경 변수 안내',
      desc: '잘 알려진 변수에 대한 간단한 설명을 보여주고, 경로 항목의 해석할 수 없는 %VAR% 참조에 대해 경고합니다.',
    },
    {
      icon: 'undo',
      title: '스테이징 전 로컬 실행 취소',
      desc: '스테이징 전 상세 패널에서 여러 단계의 Ctrl+Z를 사용할 수 있습니다. 드래그 순서 변경과 텍스트 편집은 별도의 실행 취소 단계로 취급됩니다.',
    },
    {
      icon: 'progress',
      title: '적용 진행률 및 로그',
      desc: '스테이징된 변경 사항이 레지스트리에 기록되는 동안 진행률 표시줄과 변수별 로그로 정확히 무슨 일이 일어나는지 보여줍니다.',
    },
    {
      icon: 'transfer',
      title: '가져오기 / 내보내기',
      desc: '.json과 .reg 형식을 읽고 쓰며, PowerShell, DSC, Ansible 친화적인 파일로도 내보낼 수 있습니다. 쓰기 전에 항상 미리 볼 수 있습니다.',
    },
    {
      icon: 'resize',
      title: '크기 조절 가능한 패널',
      desc: '사이드바와 스냅샷 패널을 원하는 너비로 드래그하세요. 크기는 재시작 후에도 기억됩니다.',
    },
    {
      icon: 'search',
      title: '명령어 확인',
      desc: '명령어를 찾을 수 없는 이유를 확인하세요 — 이름이나 exe 경로로 유효 PATH를 검색하고 가려진 중복 항목을 표시합니다.',
    },
    {
      icon: 'terminal',
      title: '명령줄 인터페이스',
      desc: '스크립트에서 환경 변수를 읽고 내보내고 편집하세요. 변경 명령은 기본적으로 미리 실행만 하며 --apply를 추가해야 기록합니다.',
    },
    {
      icon: 'refresh',
      title: '열린 터미널 새로 고침',
      desc: '적용 후 한 줄 명령을 복사해 실행하면 열려 있는 PowerShell, Git Bash, cmd를 다시 시작하지 않고 최신 상태로 만들 수 있습니다. 이전 값을 쓰는 앱은 \'실행 중인 프로세스\' 창에서 확인할 수 있습니다.',
    },
    {
      icon: 'profile',
      title: '터미널 프로필',
      desc: 'JDK 버전이나 프록시 켜기/끄기처럼 변수 묶음을 하나의 터미널에서만 전환하고, 명령 하나로 되돌립니다. 설정은 일반 TOML 파일이며 레지스트리에는 기록하지 않습니다.',
    },
  ],
  comparison: {
    heading: 'Windows 기본 편집기 vs. Envarly',
    lead: '간단한 수정은 기본 창으로도 가능하지만, PATH 정리나 복구·진단이 필요해지면 차이가 분명해집니다.',
    columns: {
      capability: '기능',
      windows: 'Windows 기본',
      envarly: 'Envarly',
    },
    rows: [
      {
        capability: '쓰기 전 diff 검토',
        windows: '확인 시 즉시 기록, diff 없음',
        windowsState: 'none',
        envarly: '모든 편집·가져오기·복원을 적용 전 diff 창에서 검토',
      },
      {
        capability: 'PATH 편집 및 검증',
        windows: '단순 목록, 경로 검증·드래그 정렬 없음',
        windowsState: 'partial',
        envarly: '드래그/키보드 정렬, 실시간 ✓/✗ 검증, 폴더 선택, %VAR% 검사',
      },
      {
        capability: '백업 및 되돌리기',
        windows: '수동 레지스트리 내보내기만 가능',
        windowsState: 'none',
        envarly: 'DPAPI 암호화 스냅샷(적용 전 자동 저장) 및 다단계 실행 취소',
      },
      {
        capability: '민감 정보 보호',
        windows: '감지나 마스킹 없음',
        windowsState: 'none',
        envarly: '35개 이상 토큰 형식 감지 및 내보내기 전 경고',
      },
      {
        capability: '진단 및 명령어 확인',
        windows: '기본 제공 없음',
        windowsState: 'none',
        envarly: '잘못된 REG_SZ, 깨진 참조, 중복 PATH 및 가려진 명령 감지',
      },
      {
        capability: '열린 터미널 및 실행 중인 앱',
        windows: '터미널·앱을 직접 재시작해야 함',
        windowsState: 'none',
        envarly: '한 줄 shell-sync 및 실행 중인 프로세스 차이 검사기',
      },
      {
        capability: 'CLI 및 자동화',
        windows: 'setx는 1024자 잘림, 미리 실행 없음',
        windowsState: 'partial',
        envarly: '기본 드라이런(--apply로 기록), path·doctor·profile·snapshot 지원',
      },
    ],
  },
  cli: {
    badge: '단일 바이너리 · GUI & CLI',
    heading: '스크립트와 터미널에서도 그대로 안전하게',
    lead: '같은 envarly.exe에 인자를 넘겨 PATH 정리, 열린 셸 동기화, 프로필 전환, 환경 진단을 자동화할 수 있습니다. 모든 쓰기 명령은 기본적으로 드라이런으로 동작합니다.',
    dryRunPill: '기본 드라이런 · --apply로 기록',
    tabs: [
      {
        id: 'path',
        label: 'PATH 정리',
        summary: '존재하지 않거나 중복된 PATH 항목을 미리 확인하고, 폴더를 안전하게 추가하며 실제 실행 파일을 추적합니다.',
        code: [
          '# 드라이런: 없는 경로와 중복 PATH 항목 미리보기',
          'envarly path clean',
          '',
          '# 동일한 항목이 없을 때만 폴더 추가',
          'envarly path add C:\\tools --scope user --apply',
          '',
          '# 실제로 실행되는 node.exe와 가려진 항목 확인',
          'envarly check node',
        ].join('\n'),
      },
      {
        id: 'sync',
        label: '셸 동기화·점검',
        summary: '열려 있는 터미널을 재시작 없이 최신 상태로 갱신하거나, 실행 중인 앱에 남은 이전 값을 점검합니다.',
        code: [
          '# 현재 PowerShell 창을 그 자리에서 새로 고침',
          'envarly shell-sync --shell pwsh | Out-String | Invoke-Expression',
          '',
          '# Git Bash에서도 동일하게 적용',
          'eval "$(envarly shell-sync --shell bash)"',
          '',
          '# 실행 중인 프로세스에 이전 값이 남은 변수 확인',
          'envarly process list code',
          'envarly process diff 12345',
        ].join('\n'),
      },
      {
        id: 'profiles',
        label: '터미널 프로필',
        summary: 'TOML 파일로 하나의 터미널에서만 JDK 버전이나 프록시 설정을 전환하고 복원합니다. 레지스트리는 건드리지 않습니다.',
        code: [
          '# 기존 변수로 TOML 프로필 파일 생성',
          'envarly profile new java21 --from JAVA_HOME',
          '',
          '# 현재 터미널에만 적용 (레지스트리에 기록하지 않음)',
          'envarly profile use java21 --shell pwsh | Out-String | Invoke-Expression',
          '',
          '# 한 줄 명령으로 원래 터미널 환경 복원',
          'envarly profile off --shell pwsh | Out-String | Invoke-Expression',
        ].join('\n'),
      },
      {
        id: 'doctor',
        label: '진단·스냅샷',
        summary: '스크립트에서 환경 진단을 실행하거나 .env 가져오기 diff를 확인하고, 암호화된 스냅샷을 비교·복원합니다.',
        code: [
          '# GUI와 동일한 환경 진단 실행 (문제 발견 시 종료 코드 2)',
          'envarly doctor',
          '',
          '# .env 가져오기 diff 미리보기 (적용 시 --apply 추가)',
          'envarly import .env --format dotenv --scope user',
          '',
          '# 최신 암호화 스냅샷과 비교하거나 되돌리기',
          'envarly snapshot diff latest',
          'envarly snapshot restore latest --apply',
        ].join('\n'),
      },
    ],
    note: '텍스트 출력에서는 감지된 시크릿을 기본적으로 마스킹합니다(표시하려면 --show-secrets 사용).',
    docsLink: '전체 CLI 가이드 →',
  },
  cta: {
    heading: 'Windows 환경 변수를 더 안전하게 관리해 보세요',
    lead: '무료·오픈소스·텔레메트리 없음. WinGet으로 설치하거나 GitHub Releases에서 설치 관리자, MSI, 포터블 ZIP을 내려받으세요.',
  },
  audience: {
    heading: '누구를 위한 도구인가요?',
    paragraphs: [
      'Envarly는 Windows 10과 11에서 사용자 및 시스템 환경 변수를 자주 편집하는 개발자와 파워 유저를 위해 만들어졌습니다 — 기본 Windows 설정 패널보다 더 안전하고 시각적인 대안을 제공합니다.',
      '어수선한 PATH 변수를 정리하든, 환경 변수로 저장된 API 키를 교체하든, 팀의 .env 기준선을 가져오든, 설치 실패 후 스냅샷을 복원하든 — Envarly는 레지스트리에 어떤 것이 기록되기 전에 완전한 가시성을 제공합니다.',
    ],
  },
  stack: {
    label: 'Built with',
    items: ['Tauri v2', 'React 19', 'TypeScript', 'Hozo', 'Tailwind CSS v4', 'Rust'],
  },
  privacyNote: '앱에는 텔레메트리가 없습니다 — 유일한 네트워크 요청은 GitHub에서 매일 새 버전을 확인하는 것뿐입니다. (이 웹사이트는 방문자 분석을 사용하지만, 앱 자체는 사용하지 않습니다.)',
  footer: {
    copyright: '© 2026 Envarly · MIT License',
    releases: '릴리스',
    license: '라이선스',
    breadcrumb: '이동 경로',
  },
};

export const viCopy: LandingCopy = {
  faq: {
    heading: 'Câu hỏi thường gặp',
    items: [
      {
        id: 'windows-editor',
        question: 'Envarly khác gì so với trình chỉnh sửa biến môi trường của Windows?',
        answer: 'Envarly cho phép chuẩn bị nhiều thay đổi biến môi trường và xem các khác biệt trước khi áp dụng. Ứng dụng còn có trình chỉnh sửa danh sách PATH với tính năng chọn thư mục và kiểm tra đường dẫn, phát hiện thông tin bí mật và ảnh chụp nhanh được mã hóa.',
      },
      {
        id: 'path',
        question: 'Tôi có thể thêm thư mục vào PATH và thay đổi thứ tự không?',
        answer: 'Có. Trong trình chỉnh sửa danh sách PATH, nhập đường dẫn hoặc chọn thư mục, sau đó kéo các mục để sắp xếp lại. Bạn cũng có thể chuyển dòng bằng phím mũi tên và đổi thứ tự bằng Alt + Lên/Xuống. Đưa thay đổi vào danh sách chờ và xem khác biệt trước khi áp dụng.',
      },
      {
        id: 'preview',
        question: 'Tôi có thể xem lại thay đổi biến môi trường trước khi lưu không?',
        answer: 'Có. Việc chỉnh sửa và đưa vào danh sách chờ không ghi vào registry. Hộp thoại áp dụng hiển thị các mục thêm, sửa và xóa cùng giá trị trước và sau, cũng như khác biệt từng mục PATH. Chỉ khi xác nhận áp dụng thì các thay đổi đang chờ mới được ghi.',
      },
      {
        id: 'snapshots',
        question: 'Tôi có thể sao lưu biến môi trường và khôi phục trạng thái trước đó không?',
        answer: 'Có. Bạn có thể lưu ảnh chụp nhanh có tên; ứng dụng cũng tự động lưu trước khi áp dụng thay đổi. Khi khôi phục, các khác biệt được đưa vào danh sách chờ để xem lại, kể cả việc xóa các biến được thêm sau thời điểm chụp. Ảnh chụp được mã hóa bằng Windows DPAPI và chỉ cùng tài khoản Windows trên cùng máy tính mới giải mã được; chúng không phải bản sao lưu để chuyển sang máy khác.',
      },
      {
        id: 'admin',
        question: 'Tôi có thể dùng Envarly mà không có quyền quản trị không?',
        answer: 'Có. Bạn có thể xem biến Người dùng và Hệ thống, đồng thời chỉnh sửa biến Người dùng của mình mà không cần quyền quản trị. Thay đổi biến Hệ thống hoặc chỉnh sửa tài khoản khác cần quyền quản trị. Khi cần, bạn có thể khởi động lại ứng dụng với quyền quản trị.',
      },
      {
        id: 'terminal',
        question: 'Tại sao biến môi trường đã thay đổi chưa được cập nhật trong terminal?',
        answer: 'Tiến trình đang chạy giữ môi trường riêng của nó. Envarly thông báo cho Windows sau khi áp dụng, nên các ứng dụng mở sau đó từ menu Start hoặc File Explorer sẽ thấy giá trị mới, nhưng không thể thay môi trường của shell đang chạy. Sau khi áp dụng, Envarly hiển thị một lệnh một dòng (envarly shell-sync) để cập nhật ngay cửa sổ PowerShell, Git Bash hoặc cmd đang mở. Với các ứng dụng khác, cửa sổ “Tiến trình đang chạy” cho biết biến nào vẫn còn giá trị cũ; hãy khởi động lại ứng dụng đó hoặc trình soạn thảo đã mở nó.',
      },
      {
        id: 'cli',
        question: 'Tôi có thể dùng Envarly từ dòng lệnh hoặc script không?',
        answer: 'Có. get, list, export, doctor và check dùng để đọc; set, delete, import, path và snapshot restore dùng để thay đổi. Các lệnh thay đổi mặc định chỉ chạy thử và chỉ ghi vào registry khi thêm --apply. shell-sync cập nhật terminal đang mở, process diff so sánh ứng dụng đang chạy với registry, và profile chuyển một nhóm biến trong một terminal. Chạy envarly --help để xem các lệnh và tùy chọn.',
      },
    ],
    cliSetup: 'Chạy từ terminal. Thêm thư mục cài đặt Envarly vào PATH bằng ứng dụng, hoặc dùng đường dẫn đầy đủ tới envarly.exe.',
    cliDocs: 'Cách dùng CLI và ví dụ',
  },
  lang: 'vi',
  title: 'Envarly — Trình quản lý biến môi trường Windows',
  description: 'Mọi thay đổi đều được xem trước dạng diff trước khi ghi vào registry. Chỉnh sửa PATH an toàn, phát hiện thông tin nhạy cảm, ảnh chụp nhanh mã hóa. Miễn phí, mã nguồn mở, dành cho Windows 10/11.',
  ogDescription: 'Mọi thay đổi đều được xem trước dạng diff trước khi ghi vào registry. Chỉnh sửa PATH an toàn, phát hiện thông tin nhạy cảm, ảnh chụp nhanh mã hóa. Miễn phí, mã nguồn mở, dành cho Windows 10/11.',
  canonicalPath: '/envarly/vi/',
  nav: {
    features: 'Tính năng',
    cli: 'CLI',
    faq: 'FAQ',
    download: 'Tải xuống',
  },
  hero: {
    eyebrow: `Trình quản lý biến môi trường Windows · v${VERSION}`,
    headline: 'Xem trước mọi thay đổi trước khi ghi vào registry Windows.',
    lead: 'Chỉnh sửa, kiểm tra và bảo vệ biến môi trường Windows của bạn. Xem trước mọi thay đổi trước khi áp dụng, dọn dẹp các mục PATH bằng công cụ chọn thư mục, và giữ mọi lần ghi vào registry đều có chủ đích.',
    download: `Tải xuống v${VERSION} cho Windows`,
    github: 'Xem trên GitHub →',
    trust: [
      { icon: 'shield-check', label: 'Không thu thập dữ liệu' },
      { icon: 'lock', label: 'Ảnh chụp mã hóa DPAPI' },
      { icon: 'code', label: 'Mã nguồn mở MIT' },
      { icon: 'windows', label: 'Windows 10 / 11' },
    ],
  },
  install: {
    label: 'Hoặc cài đặt bằng WinGet:',
    copy: 'Sao chép',
    copied: 'Đã sao chép!',
  },
  screenshots: {
    videoAlt: 'Envarly — video ngắn: sửa một mục PATH bị lỗi và xem lại thay đổi trước khi áp dụng',
    pathEditorAlt: 'Envarly — trình chỉnh sửa PATH với kiểm tra từng mục và thay đổi đang chờ',
    applyModalAlt: 'Envarly — hộp thoại xác nhận áp dụng với chế độ xem đầy đủ khác biệt cho các mục PATH',
    videoLabel: 'Video giới thiệu',
    firstLabel: 'Ảnh chụp màn hình 1',
    secondLabel: 'Ảnh chụp màn hình 2',
    prevLabel: 'Ảnh chụp màn hình trước',
    nextLabel: 'Ảnh chụp màn hình tiếp theo',
    tabs: ['Video hướng dẫn', 'Trình sửa PATH', 'Xem trước diff'],
    captions: [
      'Sửa mục PATH bị lỗi, đưa vào danh sách chờ và xem diff trước khi áp dụng.',
      'Kiểm tra từng mục PATH theo thời gian thực, kéo để sắp xếp và chọn thư mục ngay tại chỗ.',
      'Xem toàn bộ mục thêm, sửa, xóa trong một hộp thoại diff trước khi ghi.',
    ],
  },
  workflow: {
    heading: 'Quy trình 3 bước an toàn',
    lead: 'Mọi chỉnh sửa đều đi qua hàng chờ cục bộ để registry Windows không bao giờ bị thay đổi ngoài ý muốn.',
    steps: [
      {
        icon: 'pencil',
        title: 'Đưa thay đổi vào hàng chờ',
        desc: 'Sửa biến, kéo thả sắp xếp PATH hoặc nhập tệp .json, .reg, .env — mọi thứ đều giữ cục bộ kèm hoàn tác nhiều bước.',
      },
      {
        icon: 'diff',
        title: 'Xem trước toàn bộ diff',
        desc: 'Mở hộp thoại Apply để xem tập trung mọi mục thêm, sửa, xóa và thay đổi PATH, kèm cảnh báo bí mật và ảnh chụp tự động.',
      },
      {
        icon: 'refresh',
        title: 'Áp dụng và đồng bộ terminal',
        desc: 'Ghi có kiểm chứng (hoàn tác nếu lỗi), thông báo Windows và sao chép lệnh shell-sync một dòng cho terminal đang mở.',
      },
    ],
  },
  featuresHeading: 'Tính năng',
  featuresLead: 'Mọi thứ bạn cần để quản lý biến môi trường một cách an toàn.',
  features: [
    {
      icon: 'diff',
      title: 'Xem trước diff',
      desc: 'Mọi thay đổi đã xếp hàng đều được hiển thị dưới dạng diff trước khi bạn nhấn Apply — không có gì được ghi vào registry nếu chưa qua bước xem xét này.',
    },
    {
      icon: 'key',
      title: 'Phát hiện thông tin nhạy cảm',
      desc: 'Suy đoán dựa trên tên biến và đối chiếu mẫu giá trị trên hơn 35 định dạng token — GitHub, AWS, Anthropic, Stripe, npm và nhiều hơn nữa.',
    },
    {
      icon: 'external-change',
      title: 'Phát hiện thay đổi bên ngoài',
      desc: 'Phát hiện các thay đổi registry do tiến trình khác thực hiện trong khi Envarly đang mở. Hiển thị khác biệt và cho phép áp dụng chọn lọc từng mục.',
    },
    {
      icon: 'snapshot',
      title: 'Ảnh chụp nhanh & chế độ demo',
      desc: 'Lưu các ảnh chụp nhanh có tên của toàn bộ môi trường, được mã hóa bằng DPAPI. Chế độ demo mở dữ liệu mẫu chân thực để chụp màn hình và trình diễn mà không ảnh hưởng đến registry thật của bạn.',
    },
  ],
  otherFeaturesHeading: 'Còn có thêm',
  otherFeatures: [
    {
      icon: 'path',
      title: 'Trình chỉnh sửa PATH thực dụng',
      desc: 'Sắp xếp lại các mục, kiểm tra từng mục bằng dấu ✓ / ✗ theo thời gian thực, chuyển đổi giữa dạng danh sách và văn bản thuần, di chuyển qua các dòng bằng bàn phím, và chọn thư mục — tất cả mà không cần rời khỏi trình chỉnh sửa.',
    },
    {
      icon: 'guidance',
      title: 'Hướng dẫn về biến môi trường',
      desc: 'Hiển thị mô tả ngắn gọn cho các biến phổ biến và cảnh báo khi có tham chiếu %VAR% không thể giải quyết trong các mục đường dẫn.',
    },
    {
      icon: 'undo',
      title: 'Hoàn tác cục bộ trước khi xếp hàng',
      desc: 'Ctrl+Z nhiều bước trong bảng chi tiết trước khi xếp hàng. Sắp xếp lại bằng kéo thả và chỉnh sửa văn bản là các bước hoàn tác độc lập.',
    },
    {
      icon: 'progress',
      title: 'Tiến trình áp dụng & nhật ký',
      desc: 'Thanh tiến trình và nhật ký theo từng biến cho biết chính xác điều gì đang xảy ra khi các thay đổi đang chờ được ghi vào registry.',
    },
    {
      icon: 'transfer',
      title: 'Nhập / Xuất',
      desc: 'Đọc và ghi định dạng .json và .reg, cùng khả năng xuất sang các tệp thân thiện với PowerShell, DSC và Ansible. Xem trước trước khi ghi bất kỳ điều gì.',
    },
    {
      icon: 'resize',
      title: 'Bảng có thể đổi kích thước',
      desc: 'Kéo thanh bên và bảng ảnh chụp nhanh đến độ rộng bạn muốn. Kích thước được ghi nhớ qua các lần khởi động lại.',
    },
    {
      icon: 'search',
      title: 'Kiểm tra lệnh',
      desc: 'Tìm hiểu tại sao một lệnh không được tìm thấy — tìm kiếm PATH hiệu lực theo tên hoặc đường dẫn exe và đánh dấu các bản sao bị che khuất.',
    },
    {
      icon: 'terminal',
      title: 'Giao diện dòng lệnh',
      desc: 'Đọc, xuất và chỉnh sửa biến môi trường từ script. Các lệnh thay đổi mặc định chỉ chạy thử và cần --apply để ghi.',
    },
    {
      icon: 'refresh',
      title: 'Cập nhật terminal đang mở',
      desc: 'Sau khi áp dụng, sao chép lệnh một dòng để cập nhật cửa sổ PowerShell, Git Bash hoặc cmd đang mở mà không cần khởi động lại. Cửa sổ “Tiến trình đang chạy” cho biết ứng dụng nào vẫn dùng giá trị cũ.',
    },
    {
      icon: 'profile',
      title: 'Hồ sơ terminal',
      desc: 'Chuyển một nhóm biến trong một terminal, như phiên bản JDK hoặc bật/tắt proxy, từ một tệp TOML thông thường và hoàn tác bằng một lệnh. Không ghi gì vào registry.',
    },
  ],
  comparison: {
    heading: 'Trình sửa sẵn của Windows vs. Envarly',
    lead: 'Hộp thoại mặc định đủ cho một chỉnh sửa nhỏ, cho đến khi một lỗi gõ làm hỏng PATH hoặc xóa mất khóa không thể khôi phục.',
    columns: {
      capability: 'Khả năng',
      windows: 'Windows mặc định',
      envarly: 'Envarly',
    },
    rows: [
      {
        capability: 'Xem trước diff trước khi ghi',
        windows: 'Ghi ngay khi bấm OK, không có diff',
        windowsState: 'none',
        envarly: 'Hộp thoại diff cho mọi chỉnh sửa, nhập và khôi phục',
      },
      {
        capability: 'Chỉnh sửa & kiểm tra PATH',
        windows: 'Danh sách đơn giản, không kiểm tra hay kéo thả',
        windowsState: 'partial',
        envarly: 'Kéo thả/phím tắt, kiểm tra ✓/✗ trực tiếp, chọn thư mục & kiểm tra %VAR%',
      },
      {
        capability: 'Sao lưu & khôi phục',
        windows: 'Chỉ xuất registry thủ công',
        windowsState: 'none',
        envarly: 'Ảnh chụp mã hóa DPAPI (tự động trước khi ghi) & hoàn tác nhiều bước',
      },
      {
        capability: 'Bảo vệ thông tin bí mật',
        windows: 'Không phát hiện hay ẩn giá trị',
        windowsState: 'none',
        envarly: 'Nhận diện 35+ định dạng token và cảnh báo trước khi xuất',
      },
      {
        capability: 'Chẩn đoán & kiểm tra lệnh',
        windows: 'Không có sẵn',
        windowsState: 'none',
        envarly: 'Phát hiện sai kiểu REG_SZ, tham chiếu hỏng, trùng lặp & lệnh bị che khuất',
      },
      {
        capability: 'Terminal & ứng dụng đang mở',
        windows: 'Phải tự khởi động lại thủ công',
        windowsState: 'none',
        envarly: 'Lệnh shell-sync một dòng & chế độ xem chênh lệch tiến trình đang chạy',
      },
      {
        capability: 'CLI & tự động hóa',
        windows: 'setx cắt ở 1024 ký tự, không có chạy thử',
        windowsState: 'partial',
        envarly: 'Mặc định chạy thử (--apply), hỗ trợ path, doctor, profile & snapshot',
      },
    ],
  },
  cli: {
    badge: 'Cùng một tệp thực thi · GUI & CLI',
    heading: 'Sẵn sàng cho terminal và script',
    lead: 'Truyền tham số cho cùng tệp envarly.exe để dọn PATH, đồng bộ shell đang mở, chuyển hồ sơ hay chạy chẩn đoán. Mọi lệnh ghi mặc định chỉ chạy thử.',
    dryRunPill: 'mặc định chạy thử · --apply để ghi',
    tabs: [
      {
        id: 'path',
        label: 'Dọn PATH',
        summary: 'Xem trước các mục PATH hỏng hoặc trùng lặp, thêm thư mục an toàn và kiểm tra tệp thực thi nào đang được chạy.',
        code: [
          '# Chạy thử: xem trước mục PATH không tồn tại và bị trùng',
          'envarly path clean',
          '',
          '# Chỉ thêm thư mục nếu chưa có mục tương đương',
          'envarly path add C:\\tools --scope user --apply',
          '',
          '# Xem tệp node.exe nào được chạy và các bản sao bị che khuất',
          'envarly check node',
        ].join('\n'),
      },
      {
        id: 'sync',
        label: 'Đồng bộ & kiểm tra',
        summary: 'Cập nhật ngay cửa sổ terminal đang mở mà không cần khởi động lại, hoặc kiểm tra tiến trình nào vẫn dùng giá trị cũ.',
        code: [
          '# Cập nhật trực tiếp cửa sổ PowerShell hiện tại',
          'envarly shell-sync --shell pwsh | Out-String | Invoke-Expression',
          '',
          '# Tương tự trong Git Bash',
          'eval "$(envarly shell-sync --shell bash)"',
          '',
          '# Xem biến nào vẫn còn giá trị cũ trong tiến trình đang chạy',
          'envarly process list code',
          'envarly process diff 12345',
        ].join('\n'),
      },
      {
        id: 'profiles',
        label: 'Hồ sơ terminal',
        summary: 'Chuyển đổi bộ biến môi trường (như phiên bản JDK hoặc proxy) trong một terminal từ tệp TOML thuần — không ghi vào registry.',
        code: [
          '# Tạo tệp hồ sơ TOML từ các biến hiện có',
          'envarly profile new java21 --from JAVA_HOME',
          '',
          '# Chỉ áp dụng cho terminal này (không chạm vào registry)',
          'envarly profile use java21 --shell pwsh | Out-String | Invoke-Expression',
          '',
          '# Khôi phục môi trường ban đầu của terminal bằng một lệnh',
          'envarly profile off --shell pwsh | Out-String | Invoke-Expression',
        ].join('\n'),
      },
      {
        id: 'doctor',
        label: 'Chẩn đoán & ảnh chụp',
        summary: 'Chạy chẩn đoán từ script, xem trước diff nhập .env, hoặc so sánh và khôi phục ảnh chụp đã mã hóa.',
        code: [
          '# Chạy chẩn đoán như GUI (trả về mã 2 nếu phát hiện lỗi)',
          'envarly doctor',
          '',
          '# Xem trước diff khi nhập .env (thêm --apply khi sẵn sàng)',
          'envarly import .env --format dotenv --scope user',
          '',
          '# So sánh hoặc khôi phục về ảnh chụp mã hóa gần nhất',
          'envarly snapshot diff latest',
          'envarly snapshot restore latest --apply',
        ].join('\n'),
      },
    ],
    note: 'Đầu ra văn bản mặc định ẩn thông tin bí mật phát hiện được (dùng --show-secrets để hiển thị).',
    docsLink: 'Xem tài liệu CLI đầy đủ →',
  },
  cta: {
    heading: 'Sẵn sàng chỉnh sửa biến môi trường Windows an toàn hơn?',
    lead: 'Miễn phí, mã nguồn mở, hoạt động cục bộ. Cài qua WinGet hoặc tải trình cài đặt, MSI hay bản ZIP di động từ GitHub Releases.',
  },
  audience: {
    heading: 'Dành cho ai?',
    paragraphs: [
      'Envarly được xây dựng cho các nhà phát triển và người dùng có kinh nghiệm trên Windows 10 và 11, những người thường xuyên chỉnh sửa biến môi trường Người dùng và Hệ thống — và muốn một giải pháp thay thế an toàn hơn, trực quan hơn so với bảng Cài đặt tích hợp sẵn của Windows.',
      'Dù bạn đang dọn dẹp một biến PATH lộn xộn, xoay vòng API key được lưu dưới dạng biến môi trường, nhập baseline .env của nhóm, hay khôi phục ảnh chụp nhanh sau một lần cài đặt lỗi — Envarly cho bạn toàn quyền kiểm soát trước khi bất kỳ điều gì được ghi vào registry.',
    ],
  },
  stack: {
    label: 'Built with',
    items: ['Tauri v2', 'React 19', 'TypeScript', 'Hozo', 'Tailwind CSS v4', 'Rust'],
  },
  privacyNote: 'Ứng dụng không thu thập dữ liệu từ xa — yêu cầu mạng duy nhất là kiểm tra phiên bản mới hằng ngày trên GitHub. (Trang web này sử dụng công cụ phân tích truy cập, bản thân ứng dụng thì không.)',
  footer: {
    copyright: '© 2026 Envarly · MIT License',
    releases: 'Bản phát hành',
    license: 'Giấy phép',
    breadcrumb: 'Đường dẫn',
  },
};
