import json
from pathlib import Path

diff_titles = []
for i in range(1, 13):
    m_data = json.load(open(f'content/m{i}.json', encoding='utf-8'))
    for l in m_data['lessons']:
        lid = l['id']
        m_title = l.get('title')
        en_path = Path('content/enriched') / f'{lid}.json'
        if en_path.exists():
            en_data = json.load(open(en_path, encoding='utf-8'))
            en_title = en_data.get('title')
            if m_title != en_title:
                diff_titles.append((lid, m_title, en_title))

print(f"Total title differences: {len(diff_titles)}")
for lid, mt, et in diff_titles:
    print(f"{lid}: m*.json='{mt}' vs enriched='{et}'")
