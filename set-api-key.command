#!/bin/bash
# Double-click this file in Finder. It prompts for the THU API key
# (hidden while typing), then writes it to .env.local next to this script.
cd "$(dirname "$0")" || exit 1
python3 -c "
import getpass, pathlib
k = getpass.getpass('貼上你的 THU API Key，然後按 Enter（輸入時看不到字是正常的）: ').strip()
if not k:
    print('沒有輸入任何內容，結束。')
else:
    p = pathlib.Path('.env.local')
    p.write_text(f'AI_API_KEY={k}\nAI_BASE_URL=https://api.ithu.tw/v1\n')
    p.chmod(0o600)
    print(f'寫入完成（key 長度 {len(k)}）。可以關閉這個視窗，回去跟我說「改好了」。')
"
echo ""
read -n 1 -s -r -p "按任意鍵關閉視窗..."
echo ""
