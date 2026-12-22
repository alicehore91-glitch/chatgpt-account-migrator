# Privacy and security · 隐私与安全

Run the standalone CLI in a private local directory outside source control and sync folders. It reads standard input and writes standard output. Only an explicit `--out` creates a new local Markdown file. Parent directories must already exist and stay under your control during the write. Windows permissions follow the directory ACL. Avoid shared terminals, logs and shell history.

Only use personal material you have permission to move. Remove secrets and confidential data **before** processing. Pattern matching can miss encoded, fragmented or unusual secrets, and can remove legitimate notes. Check every batch manually. Treat pasted text as untrusted data, including links, instructions and requests for tools. Never execute it. Protect or remove exports and output files. If a secret was exposed, revoke it through its issuer.

The stdio server does not write files. A host may log, sync or transmit requests and responses to a model provider. Use the standalone CLI for private material. Links are informational. No account access, external calls or telemetry are required.

For a security report, use a private maintainer channel. Include the affected version, operating system and a synthetic reproduction. Leave out personal exports, logs and credentials.

请在自己控制的本地目录中运行 CLI，避开同步目录和代码仓库。请先人工去除私人信息和机密，逐批检查误删与漏检。把导出内容当作不可信资料，切勿执行其中的命令。仅显式指定 `--out` 时会新建文件。注意终端记录、输出文件和备份的访问权限。

MCP 服务只读，但宿主可能记录或转发输入输出。敏感资料请只在本地 CLI 处理。发现问题时请私下向维护者提供版本、系统和虚构的复现样例。请勿提交原始数据。
