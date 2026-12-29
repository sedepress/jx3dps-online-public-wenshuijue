"""Prepare native-engine fixtures without rewriting Excel's native features.

Only C26/N23 inputs and calculation caches/settings change. Original formulas,
styles, protection, x14 validations and external-link parts are retained.
No expected answer is written into a workbook.
"""
from pathlib import Path
import zipfile, re, json, hashlib, copy, xml.sax.saxutils as xml

root = Path(__file__).resolve().parents[2]
source = root / '藏剑配装计算器苍生铸世测试版ver1.0(202611050015).xlsx'
out = root / 'outputs/wps-validation-20261106'
cycles = ['叠锋意截锋2+2循环','叠锋意碧归循环','叠锋意斩岳循环','叠锋意截锋3+2循环','叠峰意截锋碧归循环']
expected = [[34555.05526621397,33504.910259493314,32794.83691823067,34093.66215983954,33568.60367713918], [37835.65348431186,37456.45895930845,35485.91748270004,37201.27136054731]]
rows=[]
with zipfile.ZipFile(source) as z:
    for k, (kind, weapon) in enumerate([('紫武','冥关孤渡·烬铸重剑(1110破无)'),('橙武','京江北誓(1110大橙武)')]):
        for i, cycle in enumerate(cycles[:5 if k==0 else 4]):
            filename=f'{k*5+i+1:02}-{kind}.xlsx'
            target=out/filename
            with zipfile.ZipFile(target,'w',compression=zipfile.ZIP_DEFLATED) as dest:
                for item in z.infolist():
                    data=z.read(item.filename)
                    if item.filename.startswith('xl/worksheets/') and item.filename.endswith('.xml'):
                        text=data.decode('utf-8')
                        if item.filename=='xl/worksheets/sheet17.xml':
                            for address,value in [('C26',weapon),('N23',cycle)]:
                                pattern=rf'<c\b([^>]*\br="{address}"[^>]*)>.*?</c>'
                                def replace(m):
                                    attrs=re.sub(r'\s+t="[^"]*"','',m[1])
                                    return f'<c{attrs} t="inlineStr"><is><t>{xml.escape(value)}</t></is></c>'
                                text,n=re.subn(pattern,replace,text,flags=re.S)
                                assert n==1,(address,n)
                        def invalidate(m):
                            cell=m[0]
                            return re.sub(r'<v(?:\s[^>]*)?>.*?</v>|<v\s*/>','',cell,flags=re.S) if re.search(r'<f(?:\s|>)',cell) else cell
                        text=re.sub(r'<c\b[^>]*>.*?</c>',invalidate,text,flags=re.S)
                        data=text.encode('utf-8')
                    elif item.filename=='xl/workbook.xml':
                        text=data.decode('utf-8')
                        text=re.sub(r'<calcPr\b[^>]*/>', '<calcPr calcId="0" calcMode="auto" fullCalcOnLoad="1" forceFullCalc="1"/>',text)
                        data=text.encode('utf-8')
                    dest.writestr(copy.copy(item),data)
            rows.append(dict(file=filename,weapon=kind,cycle=cycle,expected_dps=expected[k][i],status='pending_native_recalculation'))
manifest={'source_sha256':hashlib.sha256(source.read_bytes()).hexdigest(),'engine':'WPS Office for Mac','cases':rows}
(out/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2))
print('Prepared',len(rows),'fixtures; formula result caches cleared, native recalculation required')
