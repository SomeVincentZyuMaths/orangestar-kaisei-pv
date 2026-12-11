import collections, re, sys, json
from pathlib import Path
import pymupdf
ROOT=Path.cwd()
doc=pymupdf.open(ROOT/'midi/快晴.pdf')
events=[]
issues=[]
for page_index,page in enumerate(doc):
    shapes=page.get_drawings()
    words=page.get_text('words')
    raw=page.get_text('rawdict')
    staffs=collections.defaultdict(list)
    for d in shapes:
        for item in d['items']:
            if item[0]=='re':
                r=item[1]
                if 31.7<r.height<32.1 and r.width<5:
                    staffs[round(r.y0,1)].append(r.x1)
    tops=sorted(staffs)
    for row,top in enumerate(tops):
        track=row%3
        leadtop=tops[row-track]
        markers=sorted((w[0],int(w[4])) for w in words if w[4].isdigit() and leadtop-11<w[1]<leadtop-5)
        if not markers: raise ValueError((page_index,top))
        boundaries=[x-1 for x,_ in markers]+[max(staffs[top])+1]
        stems=[]; beams=[]
        for d in shapes:
            r=d['rect']
            if d['type']=='s' and r.width<.05 and top+34<r.y1<top+54 and r.height>4:
                stems.append((r.x0,r.y1))
            if d['type']=='f' and 1.7<r.height<2.6 and r.width>1.5 and top+34<r.y1<top+54:
                beams.append(r)
        def center(w): return (w[0]+w[2])/2
        # PyMuPDF splits words on spaces, including spaces inserted between fret glyphs.
        notes=[]
        for w in words:
            s=w[4]
            string=round((w[1]+3.05-top)/6.378)
            if not (0<=string<6 and abs(w[1]+3.05-top-string*6.378)<1):continue
            if s.startswith('<'):continue  # Harmonic touch-point annotation.
            if re.fullmatch(r'\(?\d{1,2}\)?|[xX]',s):
                notes.append((center(w),string,s))
            elif any(ch.isdigit() for ch in s):
                # Dense runs can be one PDF word. Assign each engraved digit
                # to its own rhythmic stem before parsing two-digit frets.
                buckets=collections.defaultdict(list)
                for block in raw['blocks']:
                    for line in block.get('lines',[]):
                        for span in line['spans']:
                            for ch in span['chars']:
                                a,b,c,_=ch['bbox']; cx=(a+c)/2
                                if w[0]<=cx<=w[2] and abs(b-(top+string*6.378-3.05))<1 and ch['c'] in '0123456789()' and stems:
                                    sx=min(stems,key=lambda v:abs(v[0]-cx))[0]
                                    if abs(sx-cx)<6:buckets[sx].append((cx,ch['c']))
                for sx,digits in buckets.items():
                    fret=''.join(ch for _,ch in sorted(digits))
                    if re.fullmatch(r'\(?\d{1,2}\)?',fret):notes.append((sx,string,fret))
        chars=[]
        for block in raw['blocks']:
            for line in block.get('lines',[]):
                for span in line['spans']:
                    for char in span['chars']:
                        x,y=char['origin']
                        if top-4<y<top+60: chars.append((x,char['c'],y,char['bbox'][2]))
        for idx,(_,bar) in enumerate(markers):
            lo,hi=boundaries[idx:idx+2]
            xs=[(x,y) for x,y in stems if lo<x<hi]
            columns=[]
            for x,y in xs:
                count=sum(b.x0-.3<x<b.x1+.3 and y-10<b.y1<y+1 for b in beams)
                if any(abs(cx-x)<2 and '\ue241' in s for cx,s,_,_ in chars):count=max(1,count)
                dur=1/2**count
                if any(x<cx<x+5 and '\ue1e7' in s for cx,s,_,_ in chars):dur*=1.5
                columns.append([x,dur,[],'stem'])
            for cx,s,y,_ in chars:
                if lo<cx<hi and top-1<y<top+29 and s.strip() in ('\ue4e4','\ue4e5','\ue4e6'):
                    columns.append([cx,{'\ue4e4':2,'\ue4e5':1,'\ue4e6':.5}[s.strip()],[],'rest'])
            for x,string,s in notes:
                if lo<x<hi:
                    nearby=[c for c in columns if c[3]!='rest' and abs(c[0]-x)<2.5]
                    if nearby: col=min(nearby,key=lambda c:abs(c[0]-x))
                    else:
                        col=[x,4,[],'whole'];columns.append(col)
                    col[2].append((string,s))
            columns.sort()
            total=sum(c[1] for c in columns)
            if columns and total!=4:
                # Tuplets and circled half notes in this particular engraving.
                if bar in (118,119,120,121) and track in (0,1):
                    for c in columns[:6 if bar in (118,120) else 3]: c[1]*=2/3
                elif bar==168 and track==2:
                    for c in columns[:3]: c[1]*=2/3
                elif track==2 and bar==89: columns[0][1]=1.5
                elif track==2 and bar==177: columns[0][1]=3
                elif total==3:
                    last_half=(track==2 and bar in (58,62,66,70)) or (track==0 and bar in (126,127,128))
                    columns[-1 if last_half else 0][1]+=1
            total=sum(c[1] for c in columns)
            if columns and abs(total-4)>1e-6:issues.append((page_index+1,bar,track,total,[(round(c[0],1),c[1],c[2],c[3]) for c in columns]))
            events.append((bar,track,columns))
if issues: raise ValueError(issues)
tracks=[[],[],[]]
for track in range(3):
    active={}
    for bar,_,cols in sorted((row for row in events if row[1]==track),key=lambda row:row[0]):
        beat=(bar-1)*4
        for x,duration,frets,kind in cols:
            if not frets and kind=='stem':
                for note in active.values():
                    if abs(note[0]+note[1]-beat)<.001: note[1]+=duration
            elif kind=='rest':active.clear()
            else:
                for string,s in frets:
                    if s.lower()=='x': active.pop(string,None);continue
                    pitch=[64,59,55,50,45,40][string]+int(s.strip('()'))-(track==1)
                    prev=active.get(string)
                    if s.startswith('(') and prev and prev[2]==pitch and abs(prev[0]+prev[1]-beat)<.01:
                        prev[1]+=duration
                    else:
                        note=[beat,duration,pitch,string]
                        tracks[track].append(note);active[string]=note
            beat+=duration
for track in tracks:
    for n in track:n[:2]=[round(v,6) for v in n[:2]]
out=Path(sys.argv[1])
out.write_text(json.dumps(tracks,separators=(',',':')),encoding='utf8')
print('bars',len(events)//3,'notes',[len(t) for t in tracks])
