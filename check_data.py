"""Checks products.json, facts.json and ingredients.json for mistakes.
Run it with:  python3 check_data.py
Red lines are mistakes to fix. Gaps are facts nobody has checked yet."""
import json, re, sys
from datetime import date

products = json.load(open('products.json', encoding='utf8'))
facts = json.load(open('facts.json', encoding='utf8'))['items']
ingredients = json.load(open('ingredients.json', encoding='utf8'))['items']
LEVELS = {'agree', 'guide', 'some', 'early', 'none'}
bad, gaps = [], []
real = [p for p in products if p.get('step')]
ids = [p.get('id') for p in products]
names = [re.sub(r'[^a-z0-9]', '', p['name'].lower()) for p in real]

for i in {x for x in ids if ids.count(x) > 1}: bad.append(f'Two products share the id {i}')
for n in {x for x in names if names.count(x) > 1}: bad.append(f'Same product twice: {n}')
for p in real:
    f = facts.get(p['id'])
    if not f: gaps.append(f'{p["name"]}: no facts yet'); continue
    if f['name'] != p['name']: bad.append(f'{p["name"]}: name does not match facts.json')
    if not p.get('src'): bad.append(f'{p["name"]}: no source')
    for k in f['key']:
        if k.split(':')[0] not in ingredients: bad.append(f'{p["name"]}: unknown ingredient {k}')
    price = f.get('price')
    if price:
        if not isinstance(price.get('usd'), (int, float)) or price['usd'] <= 0: bad.append(f'{p["name"]}: price is not a number')
        if not price.get('store') or not price.get('checked'): bad.append(f'{p["name"]}: price needs a store and a date')
        elif (date.today() - date.fromisoformat(price['checked'])).days > 60: gaps.append(f'{p["name"]}: price is older than 60 days')
    else: gaps.append(f'{p["name"]}: no price')
    if f.get('ingredients') and not f.get('ingredientsFrom'): bad.append(f'{p["name"]}: ingredient list needs a source')
for i in set(facts) - set(ids): bad.append(f'facts.json has {i}, which is not a product')
for k, i in ingredients.items():
    if i['level'] not in LEVELS: bad.append(f'{i["name"]}: unknown evidence level')
    if i['level'] != 'none' and not i['src']: bad.append(f'{i["name"]}: a claim with no source')
    if i['level'] != 'none' and not i['checked']: bad.append(f'{i["name"]}: no date')
    for s in i['src']:
        if not s[1].startswith('https://'): bad.append(f'{i["name"]}: source link is not https')

print(f'{len(real)} products, {len(ingredients)} ingredients')
print('\n'.join('MISTAKE  ' + b for b in bad) or 'No mistakes found.')
print(f'{len(gaps)} gaps. First 5:', *gaps[:5], sep='\n  ')
sys.exit(1 if bad else 0)
