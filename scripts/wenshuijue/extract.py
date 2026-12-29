"""Read-only extraction. Run with Python + openpyxl; never saves the source workbook."""
import hashlib
import json
from pathlib import Path
import openpyxl

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / '藏剑配装计算器苍生铸世测试版ver1.0(202611050015).xlsx'
OUT = ROOT / 'scripts/wenshuijue/reference'
w = openpyxl.load_workbook(SOURCE, data_only=False)
# Rankings and marginal-gain sheets do not feed expected DPS.
excluded = {'更新日志', '阵眼收益计算', '无穷阵眼收益计算', '无穷技能数计算', '无穷伤害与收益计算'}
cells, bounds = {}, {}
for s in w:
    if s.title in excluded:
        continue
    cells[s.title] = {}
    bounds[s.title] = [s.max_row, s.max_column]
    for row in s:
        for c in row:
            # Preserve Excel's display grouping and count controls as well as
            # damage rows; the public skill chart must use this same grouping.
            if (s.title == '伤害与收益计算' and c.row >= 10 and c.column > 30
                    and not (c.row <= 100 and c.column in {50, 51, 52, 53, 54, 55, 57})):
                continue
            if c.value is not None:
                cells[s.title][c.coordinate] = c.value
names = {n: d.attr_text for n, d in w.defined_names.items() if not n.startswith('_xlnm.')}
validations = []
for d in w['配装计算器'].data_validations.dataValidation:
    if d.type == 'list' and d.formula1:
        validations.append({'range': str(d.sqref), 'formula': d.formula1})
model = {'source': SOURCE.name, 'sha256': hashlib.sha256(SOURCE.read_bytes()).hexdigest(),
         'cells': cells, 'bounds': bounds, 'names': names, 'validations': validations}
def save(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
save(OUT / 'workbook.json', model)
print('Extracted', sum(map(len, cells.values())), 'cells; SHA256', model['sha256'])
