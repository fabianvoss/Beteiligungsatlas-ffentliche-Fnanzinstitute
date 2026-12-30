import json
rows=json.load(open('solved.json'))
matrix=[('svb','bgg-bayern','svb'),('svb','bgg-bayern','bgg-bayern'),('helaba','private-equity-thueringen','helaba'),('landkreis-mayen-koblenz','oev-online-dienste','landkreis-mayen-koblenz'),('helaba','s-markt-mehrwert-geschaeftsfuehrung','helaba')]
result=[]
for a,b,f in matrix:
 x=next(x for x in rows if (x['a'],x['b'],x['f'])==(a,b,f) and x['v']=='assetsNet' and x['screen']['width']==393 and x['screen']['height']==545)
 result.append(x)
json.dump(result,open('input.json','w'))
