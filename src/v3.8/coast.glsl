void coastSurface(vec3 n,inout vec3 base,inout float rough,inout float relief){
  vec2 wall=vec2(dot(P.xz,vec2(.92,-.392)),P.y);
  vec2 uv=abs(n.y)>.65?P.xz:vec2(P.x+.71*P.z,P.y);
  if(abs(materialKind-38.)<.4){
    float grain=wash(P.xz*1.84+P.y*.84),vein=wash(uv*vec2(5.3,1.7));
    float seam=1.-smoothstep(.015,.071,abs(vein+.19*grain-.57));
    float tide=1.-smoothstep(.15,.89+.19*grain,P.y);
    base*=.79+.32*grain+.13*vein;
    base=mix(base,base*vec3(.39,.53,.52),tide*.96);
    base=mix(base,vec3(.68,.70,.63),seam*.13*(1.-tide));
    rough=mix(.88,.26,tide);relief=.024*(grain-.5)+.006*(vein-.5);
  }else if(abs(materialKind-39.)<.4){
    vec2 blocks=n.y>.6?vec2(wall.x,dot(P.xz,vec2(.392,.92))):wall;
    blocks*=vec2(.54,n.y>.6?.89:2.02);
    blocks.x+=.48*mod(floor(blocks.y),2.);
    float seam=max(lineAtJoint(blocks.x),lineAtJoint(blocks.y));
    float streak=wash(uv*vec2(3.11,.64)),pits=wash(uv*5.2);
    base*=.86+.21*streak+.082*(pits-.5)+.077*(hash21(floor(blocks))-.5)-.21*seam;
    base=mix(base,base*vec3(.56,.67,.63),.77*(1.-smoothstep(.19,.98+.22*streak,P.y)));
    relief=.014*(pits-.5)-.009*seam;rough=.77;
  }else if(abs(materialKind-41.)<.4){
    float salt=wash(uv*vec2(1.56,.85)),drips=wash(uv*vec2(6.7,.49)+3.9);
    float foot=1.-smoothstep(2.31,3.10+.21*salt,P.y);
    base*=.945+.085*salt+.047*(drips-.5);
    base=mix(base,vec3(.52,.56,.50),.19*foot*(.55+.45*drips));
    relief=.006*(salt-.5)+.0016*(drips-.5);rough=.62;
  }else if(abs(materialKind-37.)<.4){
    vec2 tex=objectPoint.xy*vec2(38.,32.);
    float thread=sin(tex.x*6.28)*cos(tex.y*6.28)*(1.-smoothstep(.10,.46,max(fwidth(tex.x),fwidth(tex.y))));
    base*=.982+.036*wash(objectPoint.xy*3.1)+.021*thread;
    relief=.0008*thread;rough=.80;
  }else if(abs(materialKind-40.)<.4){
    vec2 deck=objectPoint.xz;
    float joint=lineAtJoint(deck.y*9.6),fibre=wash(deck*vec2(1.3,22.));
    base*=.91+.16*fibre-.24*joint;
    relief=.002*fibre-.003*joint;rough=.68;
  }else if(abs(materialKind-36.)<.4){rough=.44;}
}

vec3 coastLight(vec3 col,vec3 albedo,vec3 n,vec3 view,float sun){
  float grazing=pow(1.-abs(dot(n,view)),2.4);
  #ifdef SUMMER_BAY
  if(abs(materialKind-41.)<.4||abs(materialKind-37.)<.4){
    // Stronger red ochre paint and sunlit sailcloth against the blue channel.
    float red=smoothstep(.09,.36,albedo.r-albedo.g);
    col*=mix(vec3(1.),vec3(1.52,.71,.57),red);
    albedo*=mix(vec3(1.),vec3(1.32,.66,.52),red);
  }
  if(abs(materialKind-51.)<.4){
    vec3 sky=skyBase(reflect(-view,n));
    return mix(vec3(.008,.055,.085),sky,.08+.21*grazing);
  }
  #endif
  if(abs(materialKind-43.)<.4||abs(materialKind-46.)<.4){
    float mottling=wash(P.xz*vec2(.17,.23)+P.y*.061);
    float scree=wash(P.xz*.54+P.y*.13);
    float slope=1.-max(n.y,0.);
    float rock=max(1.-smoothstep(.14,1.60+1.33*mottling,P.y),smoothstep(.18,.59,slope+.13*mottling));
    vec3 green=mix(vec3(.26,.403,.383),vec3(.49,.59,.46),smoothstep(.25,.76,mottling));
    vec3 banks=mix(vec3(.48,.52,.51),vec3(.70,.67,.566),scree);
    vec3 land=mix(green,banks,rock*.90);
    if(materialKind>45.)land=mix(ink,green,.27)*(.83+.21*mottling);
    float ridge=max(0.,dot(n,normalize(vec3(-.58,.59,-.34))));
    land*=.75+.20*ridge+.12*mottling+.05*scree;
    float distanceToEye=distance(eye,P);
    float air=smoothstep(56.,238.,distanceToEye);
    #ifdef SUMMER_BAY
    float needles=wash(P.xz*2.4+P.y*.97);
    float crowns=wash(P.xz*.79+P.y*.38);
    land*=vec3(.76,1.01,1.012)*(.65+.54*crowns+.15*needles);
    land+=vec3(.16,.19,.048)*smoothstep(.46,.73,.6*needles+.4*crowns)*ridge;
    land+=vec3(.17,.15,.06)*ridge*ridge*smoothstep(.2,.64,mottling);
    return linearRGB(mix(land,vec3(.41,.69,.81),.012+.37*air));
    #endif
    vec3 haze=mix(vec3(.53,.67,.67),vec3(.69,.78,.79),air);
    return linearRGB(mix(land,haze,.08+.49*air));
  }
  if(abs(materialKind-49.)<.4||abs(materialKind-47.)<.4){
    col+=albedo*vec3(.19,.215,.215);
    float air=smoothstep(36.,186.,distance(P,eye));
    #ifdef SUMMER_BAY
    float facing=max(0.,dot(n,normalize(vec3(-.82,.37,.48))));
    float weathering=wash(P.xz*vec2(3.13,2.08)+.49*P.y);
    col*=.75+.27*facing+.26*weathering;
    return mix(col+albedo*vec3(.18,.15,.09)*facing,linearRGB(vec3(.40,.65,.74)),.026+.22*air);
    #endif
    return mix(col,linearRGB(vec3(.60,.71,.71)),.24+.30*air);
  }
  if(abs(materialKind-42.)<.4){
    vec2 radial=P.xz-vec2(14.,-100.);
    vec3 ray=reflect(-view,n);
    float axis=dot(radial,normalize(vec2(view.z,-view.x)));
    float rings=.5+.5*cos((P.y-10.37)*79.);
    float lens=(1.-smoothstep(.20,.38,abs(axis)))*(1.-smoothstep(.18,.46,abs(P.y-10.48)));
    vec3 glass=mix(vec3(.046,.105,.129),skyBase(ray)*.62,.23+.39*smoothstep(-.08,.59,ray.y)+.19*grazing);
    float ember=exp(-17.*axis*axis-22.*(P.y-10.49)*(P.y-10.49));
    glass=mix(glass,vec3(.54,.37,.19)+rings*vec3(.19,.15,.076),lens*.76);
    return glass+ember*vec3(.65,.34,.095)+.14*pow(max(dot(ray,sunDir),0.),48.);
  }
  if(abs(materialKind-37.)<.4){
    // Both sides of the sail transmit sky and warm sunlight through the weave.
    float through=.5+.5*dot(view,-sunDir);
    return col+albedo*(vec3(.23,.23,.20)+vec3(.46,.37,.22)*through*through)+.044*grazing;
  }
  if(abs(materialKind-41.)<.4){
    float fromSea=.37+.63*max(0.,dot(n,normalize(vec3(-.27,.18,.87))));
    #ifdef SUMMER_BAY
    float side=smoothstep(-.69,.65,dot(n,normalize(vec3(-.92,.24,.38))));
    col*=mix(vec3(.58,.69,.83),vec3(1.28,1.16,1.02),side);
    col+=vec3(.17,.085,.032)*pow(grazing,2.)*side;
    #endif
    return col+albedo*(vec3(.20,.245,.27)*fromSea+vec3(.09,.066,.041))*(1.-.53*sun);
  }
  if(materialKind>35.5&&materialKind<40.5){
    col+=albedo*vec3(.15,.19,.21)*(.58+.42*max(0.,n.y));
    if(abs(materialKind-38.)<.4){
      float wet=1.-smoothstep(.13,.72,P.y);
      #ifdef SUMMER_BAY
      float shade=smoothstep(-.05,.97,n.y)*(.55+.45*wash(P.xz*1.6+P.y));
      float fleck=wash(P.xz*3.4+P.y*3.17);
      col*=.51+.85*shade+.24*fleck;
      col+=vec3(.16,.122,.063)*shade*smoothstep(.37,.66,fleck);
      col=mix(col,col*vec3(.33,.62,.73),wet*.87);
      #endif
      col=mix(col,skyBase(reflect(-view,n)),(.025+.17*grazing)*wet);
    }
  }
  return col;
}
