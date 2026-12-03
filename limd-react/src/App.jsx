import { useEffect, useMemo, useRef, useState } from 'react'
import { api, getToken, clearToken } from './api'
import { LayoutDashboard, Users, GraduationCap, BookOpen, Settings, Search, Bell, Plus, Menu, X, Pencil, Trash2, ChevronDown, ClipboardList, ChartNoAxesCombined, Clock3, CircleAlert, CheckCircle2, Download, Eye, Filter, CalendarDays, FileText, Target, TrendingUp, UserRound, LogOut, ShieldCheck, Mail, Lock, Building2, BookMarked, CalendarRange, KeyRound, GitBranch, Calculator, Repeat2, Binary } from 'lucide-react'

const ROLE_LABEL={admin:'Administrador',docente:'Docente',estudiante:'Estudiante'}
const ROLE_KEY={Administrador:'admin',Docente:'docente',Estudiante:'estudiante'}
const LAB_LABEL={logica:'Lógica proposicional',conjuntos:'Teoría de conjuntos',relaciones:'Relaciones',funciones:'Funciones',grafos:'Grafos',arboles:'Árboles',conteo:'Conteo',recurrencias:'Recurrencias',booleana:'Álgebra booleana'}
const LAB_KEY=Object.fromEntries(Object.entries(LAB_LABEL).map(([k,v])=>[v,k]))
const fmtDate=(d)=>d?new Date(d).toLocaleDateString('es-MX'):'Sin fecha'
const newPractice=()=>({title:'',topic:'Lógica proposicional',group:'',attempts:2,due:new Date(Date.now()+14*864e5).toISOString().slice(0,10),description:''})
const norm=(t)=>t.replace(/\s+/g,'')
const eqLogic=(a,b)=>{const vs=[...new Set([...logicVariables(a),...logicVariables(b)])].sort();if(vs.length>8)return false;for(let i=0;i<2**vs.length;i++){const v={};vs.forEach((x,j)=>{v[x]=!!(i&(1<<(vs.length-j-1)))});if(evaluateLogic(a,v)!==evaluateLogic(b,v))return false}return true}
const GRADED={
 logica:{tasks:[
  {text:'Escribe una expresión equivalente a P → Q sin usar los símbolos → ni ↔.',target:'P → Q',forbid:'→↔'},
  {text:'Escribe una expresión equivalente a ¬(P ∧ Q) sin usar el símbolo ∧.',target:'¬(P ∧ Q)',forbid:'∧'},
  {text:'Escribe una expresión equivalente a P ↔ Q sin usar el símbolo ↔.',target:'P ↔ Q',forbid:'↔'},
  {text:'Escribe una expresión equivalente a ¬(P ∨ Q) sin usar el símbolo ∨.',target:'¬(P ∨ Q)',forbid:'∨'}],
  check:(t,s)=>{
   const src=(s.expression||'').trim()
   if(!src)return {ok:false,ratio:0,message:'Escribe una expresión en el editor.'}
   let ast;try{ast=parseLogic(src)}catch(e){return {ok:false,ratio:0,message:'Expresión inválida: '+e.message}}
   if(!eqLogic(ast,parseLogic(t.target)))return {ok:false,ratio:0,message:'La expresión no es equivalente a '+t.target+'.'}
   if([...t.forbid].some(c=>src.includes(c)))return {ok:false,ratio:0.4,message:'Es equivalente, pero usa un símbolo no permitido ('+[...t.forbid].join(' ')+').'}
   return {ok:true,ratio:1,message:'¡Correcto! La expresión es equivalente y cumple la restricción.'}}},
 conjuntos:{tasks:[
  {text:'Define A con 4 elementos y B con 3 elementos tales que A ∩ B tenga exactamente 2 elementos.',c:{a:4,b:3,i:2}},
  {text:'Define dos conjuntos A y B con 3 elementos cada uno que sean disjuntos (A ∩ B = ∅).',c:{a:3,b:3,i:0}},
  {text:'Define A con 5 elementos y B con 2 elementos tales que B ⊆ A.',c:{a:5,b:2,i:2}},
  {text:'Define A y B con 4 elementos cada uno tales que A ∪ B tenga exactamente 7 elementos.',c:{a:4,b:4,u:7}}],
  check:(t,s)=>{
   const P=(x)=>[...new Set((x||'').split(',').map(i=>i.trim()).filter(Boolean))]
   const A=P(s.A),B=P(s.B),I=A.filter(x=>B.includes(x)),got={a:A.length,b:B.length,i:I.length,u:new Set([...A,...B]).size}
   if(Object.entries(t.c).some(([k,v])=>got[k]!==v))return {ok:false,ratio:0,message:`Aún no cumple: |A|=${got.a}, |B|=${got.b}, |A∩B|=${got.i}, |A∪B|=${got.u}.`}
   return {ok:true,ratio:1,message:'¡Correcto! Los conjuntos cumplen las condiciones.'}}},
}
const GRADED_LABELS=Object.keys(GRADED).map(k=>LAB_LABEL[k])
const nav = [
 {label:'Resumen y métricas',icon:LayoutDashboard},
 {label:'Grupos y estudiantes',icon:Users},
 {label:'Prácticas y tareas',icon:ClipboardList},
 {label:'Resultados e intentos',icon:ChartNoAxesCombined},
 {label:'Configuración',icon:Settings},
]
function StudentActivityTable({tasks=[]}){return <div className="table-wrap"><table><thead><tr><th>ACTIVIDAD</th><th>FECHA</th><th>INTENTOS</th><th>CALIFICACIÓN</th><th>ESTADO</th></tr></thead><tbody>{tasks.map(t=><tr key={t.id}><td><b>{t.title}</b><small>{t.topic}</small></td><td>{t.due}</td><td>{t.used} / {t.attempts}</td><td><b>{t.score}</b></td><td><span className={'status '+(t.status==='Completada'?'done-status':'pending-status')}>{t.status}</span></td></tr>)}</tbody></table></div>}
const adminNav = [
 {label:'Resumen',icon:LayoutDashboard},
 {label:'Gestión de cuentas',icon:Users},
 {label:'Docentes y estudiantes',icon:GraduationCap},
 {label:'Asignaturas, periodos y grupos',icon:BookOpen},
 {label:'Configuración general',icon:Settings},
]
const studentNav = [
 {label:'Mi resumen',icon:LayoutDashboard},
 {label:'Prácticas asignadas',icon:ClipboardList},
 {label:'Laboratorios',icon:BookOpen},
 {label:'Actividades y resultados',icon:ChartNoAxesCombined},
 {label:'Mi avance',icon:TrendingUp},
]

const LOGIC_OPERATORS = [
 {label:'¬ NOT',value:'¬'}, {label:'∧ AND',value:' ∧ '}, {label:'∨ OR',value:' ∨ '},
 {label:'→ Implicación',value:' → '}, {label:'↔ Bicondicional',value:' ↔ '},
 {label:'(',value:'('}, {label:')',value:')'}
]
function tokenizeLogic(source){
 const tokens=[]; let i=0
 while(i<source.length){
  const rest=source.slice(i)
  if(/^\s+/.test(rest)){i+=rest.match(/^\s+/)[0].length;continue}
  const op=rest.match(/^(<->|<=>|->|=>|[()!~¬∧&*∨|+→↔])/)
  if(op){let v=op[0]; if(v==='! '||v==='!')v='¬'; if(v==='~')v='¬'; if(v==='&'||v==='*')v='∧'; if(v==='|'||v==='+')v='∨'; if(v==='->'||v==='=>')v='→'; if(v==='<->'||v==='<=>')v='↔'; tokens.push(v);i+=op[0].length;continue}
  const atom=rest.match(/^[A-Za-z][A-Za-z0-9_]*/)
  if(atom){const v=atom[0]; tokens.push(/^(true|verdadero)$/i.test(v)?'1':/^(false|falso)$/i.test(v)?'0':v.toUpperCase());i+=v.length;continue}
  if(rest[0]==='1'||rest[0]==='0'){tokens.push(rest[0]);i++;continue}
  throw new Error(`Símbolo no reconocido cerca de: ${rest.slice(0,8)}`)
 }
 return tokens
}
function parseLogic(source){
 const tokens=tokenizeLogic(source); let pos=0
 const precedence={'↔':1,'→':2,'∨':3,'∧':4}
 function primary(){
  const t=tokens[pos++]
  if(t==='¬')return {type:'not',child:primary()}
  if(t==='('){const node=expression(1);if(tokens[pos++]!==')')throw new Error('Falta cerrar un paréntesis.');return node}
  if(t===undefined)throw new Error('La expresión está incompleta.')
  if(t==='0'||t==='1')return {type:'constant',value:t==='1'}
  if(/^[A-Z][A-Z0-9_]*$/.test(t))return {type:'variable',name:t}
  throw new Error(`Se esperaba una variable o paréntesis, no "${t}".`)
 }
 function expression(min){
  let left=primary()
  while(pos<tokens.length){const op=tokens[pos],p=precedence[op];if(!p||p<min)break;pos++;const right=expression(p+(op==='→'||op==='↔'?0:1));left={type:'binary',op,left,right}}
  return left
 }
 if(!tokens.length)throw new Error('Escribe una expresión lógica.')
 const ast=expression(1);if(pos<tokens.length)throw new Error(`No se esperaba "${tokens[pos]}".`)
 return ast
}
function logicVariables(ast,set=new Set()){
 if(ast.type==='variable')set.add(ast.name)
 if(ast.type==='not')logicVariables(ast.child,set)
 if(ast.type==='binary'){logicVariables(ast.left,set);logicVariables(ast.right,set)}
 return [...set].sort()
}
function evaluateLogic(ast,values){
 if(ast.type==='constant')return ast.value
 if(ast.type==='variable')return !!values[ast.name]
 if(ast.type==='not')return !evaluateLogic(ast.child,values)
 const a=evaluateLogic(ast.left,values),b=evaluateLogic(ast.right,values)
 if(ast.op==='∧')return a&&b
 if(ast.op==='∨')return a||b
 if(ast.op==='→')return !a||b
 return a===b
}
function LogicTree({node}){
 if(node.type==='variable')return <div className="logic-node variable-node">{node.name}</div>
 if(node.type==='constant')return <div className="logic-node variable-node">{node.value?'V':'F'}</div>
 if(node.type==='not')return <div className="logic-tree-branch"><div className="logic-node operator-node">¬</div><div className="logic-tree-child"><LogicTree node={node.child}/></div></div>
 return <div className="logic-tree-branch"><div className="logic-node operator-node">{node.op}</div><div className="logic-tree-children"><div className="logic-tree-child"><LogicTree node={node.left}/></div><div className="logic-tree-child"><LogicTree node={node.right}/></div></div></div>
}
function LogicLab({onBack,session}){
 const [expression,setExpression]=useState('(P ∧ Q) → ¬R')
 const [compare,setCompare]=useState('¬P ∨ ¬Q ∨ ¬R')
 const [showCompare,setShowCompare]=useState(false)
 const [error,setError]=useState('')
 const [notice,setNotice]=useState('')
 const [activeTab,setActiveTab]=useState('tabla')
 const parsed=(()=>{try{return {ast:parseLogic(expression),error:''}}catch(e){return {ast:null,error:e.message}}})()
 const variables=parsed.ast?logicVariables(parsed.ast):[]
 const rows=parsed.ast&&variables.length<=8?Array.from({length:2**variables.length},(_,i)=>{const values={};variables.forEach((v,j)=>values[v]=!!(i&(1<<(variables.length-j-1))));return {values,result:evaluateLogic(parsed.ast,values)}}):[]
 let second=null, equivalent=null, secondError=''
 if(showCompare&&parsed.ast){try{second=parseLogic(compare);const all=[...new Set([...variables,...logicVariables(second)])].sort();if(all.length<=8){equivalent=Array.from({length:2**all.length},(_,i)=>{const vals={};all.forEach((v,j)=>vals[v]=!!(i&(1<<(all.length-j-1))));return evaluateLogic(parsed.ast,vals)===evaluateLogic(second,vals)}).every(Boolean)}}catch(e){secondError=e.message}}
 useEffect(()=>{session?.onState({expression})},[expression])
 const insert=(value)=>{setExpression(old=>old+value);setError('');setNotice('')}
 const evaluateNow=()=>{session?.onEvent('ejecucion',{op:'evaluar',expression});if(parsed.error){session?.onEvent('error',{op:'evaluar',message:parsed.error});setError(parsed.error);setNotice('');return}if(variables.length>8){setError('Para mostrar la tabla utiliza como máximo 8 variables.');return}setError('');setNotice(`Expresión válida: ${rows.filter(r=>r.result).length} de ${rows.length} combinaciones producen verdadero.`);setActiveTab('tabla')}
 return <div className="logic-lab">
  <div className="logic-lab-heading"><button className="outline-btn" onClick={onBack}>← Volver a laboratorios</button><span className="lab-kicker">LABORATORIO 01 · LÓGICA PROPOSICIONAL</span><h2>Constructor de expresiones lógicas</h2><p>Escribe una proposición, evalúala y comprueba sus resultados mediante una tabla de verdad.</p></div>
  <div className="logic-workspace">
   <section className="panel logic-editor"><div className="panel-head"><div><h3>1. Construye tu expresión</h3><p>Usa variables como P, Q y R, junto con los operadores lógicos.</p></div><span className="logic-step">EDITOR</span></div>
    <label className="logic-label">Expresión proposicional</label><input className="logic-expression-input" value={expression} onChange={e=>{setExpression(e.target.value);setError('');setNotice('')}} placeholder="Ej. (P ∧ Q) → ¬R"/>
    <div className="logic-keyboard">{['P','Q','R','S'].map(v=><button onClick={()=>insert(v)}>{v}</button>)}{LOGIC_OPERATORS.map(op=><button onClick={()=>insert(op.value)}>{op.label}</button>)}</div>
    <div className="logic-examples"><span>Ejemplos:</span><button onClick={()=>setExpression('P ∧ Q')}>P ∧ Q</button><button onClick={()=>setExpression('P → Q')}>P → Q</button><button onClick={()=>setExpression('(P ∨ Q) ↔ ¬R')}>(P ∨ Q) ↔ ¬R</button></div>
    <div className="logic-actions"><button className="primary-btn" onClick={evaluateNow}>Evaluar expresión <CheckCircle2 size={15}/></button><button className="outline-btn" onClick={()=>{setExpression('');setError('');setNotice('')}}>Limpiar</button></div>
    {error&&<div className="logic-message error-message">{error}</div>}{parsed.error&&!error&&<div className="logic-message error-message">{parsed.error}</div>}{notice&&<div className="logic-message success-message">{notice}</div>}
   </section>
   <section className="panel logic-result"><div className="panel-head"><div><h3>2. Resultado y estructura</h3><p>Vista previa del árbol sintáctico.</p></div><span className="logic-step">ANÁLISIS</span></div>
    {parsed.ast?<><div className="logic-summary"><div><small>Variables detectadas</small><b>{variables.join(', ')||'Ninguna'}</b></div><div><small>Combinaciones</small><b>{variables.length<=8?rows.length:'Más de 256'}</b></div></div><div className="logic-tree-scroll"><LogicTree node={parsed.ast}/></div></>:<div className="empty">Corrige la expresión para visualizar su estructura.</div>}
   </section>
  </div>
  <section className="panel logic-table-panel"><div className="panel-head"><div><h3>3. Análisis lógico</h3><p>Consulta la tabla de verdad o verifica si dos expresiones son equivalentes.</p></div></div>
   <div className="logic-tabs"><button className={activeTab==='tabla'?'selected':''} onClick={()=>setActiveTab('tabla')}>Tabla de verdad</button><button className={activeTab==='equivalencia'?'selected':''} onClick={()=>{setActiveTab('equivalencia');setShowCompare(true)}}>Equivalencias</button></div>
   {activeTab==='tabla'&&<>{parsed.ast&&variables.length<=8?<div className="table-wrap"><table className="logic-truth-table"><thead><tr>{variables.map(v=><th>{v}</th>)}<th>Resultado</th></tr></thead><tbody>{rows.map((r,i)=><tr key={i}>{variables.map(v=><td>{r.values[v]?'V':'F'}</td>)}<td><b className={r.result?'truth-true':'truth-false'}>{r.result?'V':'F'}</b></td></tr>)}</tbody></table></div>:<div className="empty">Introduce una expresión válida con máximo 8 variables para generar la tabla.</div>}</>}
   {activeTab==='equivalencia'&&<div className="equivalence-box"><label className="logic-label">Segunda expresión para comparar</label><input className="logic-expression-input" value={compare} onChange={e=>setCompare(e.target.value)} placeholder="Escribe otra expresión"/><button className="primary-btn" onClick={()=>{session?.onEvent('operacion',{op:'equivalencia',a:expression,b:compare});setShowCompare(true);if(!parsed.ast){setError(parsed.error);return}try{const b=parseLogic(compare);const all=[...new Set([...variables,...logicVariables(b)])].sort();if(all.length>8)throw new Error('La comparación admite hasta 8 variables.');setError('');setNotice('');setCompare(compare);setActiveTab('equivalencia')}catch(e){setError(e.message)}}}>Comprobar equivalencia</button>
    {showCompare&&parsed.ast&&secondError&&<div className="logic-message error-message">{secondError}</div>}{showCompare&&parsed.ast&&second&&!secondError&&<div className={'logic-message '+(equivalent?'success-message':'error-message')}>{equivalent?'Las expresiones son lógicamente equivalentes.':'Las expresiones NO son lógicamente equivalentes.'}</div>}
   </div>}
  </section>
  <div className="logic-help"><b>Guía rápida de operadores</b><span>¬ Negación: invierte el valor</span><span>∧ Conjunción: ambas verdaderas</span><span>∨ Disyunción: al menos una verdadera</span><span>→ Implicación: solo es falsa cuando V → F</span><span>↔ Bicondicional: ambas tienen el mismo valor</span></div>
 </div>
}

function parseSetInput(value){
 return [...new Set(value.split(',').map(item=>item.trim()).filter(Boolean))]
}
function SetLab({onBack,session}){
 const [setA,setSetA]=useState('1, 2, 3, 4')
 const [setB,setSetB]=useState('3, 4, 5, 6')
 const [universe,setUniverse]=useState('1, 2, 3, 4, 5, 6, 7, 8')
 const [operation,setOperation]=useState('union')
 const [view,setView]=useState('operations')
 useEffect(()=>{session?.onState({A:setA,B:setB})},[setA,setB])
 const A=parseSetInput(setA),B=parseSetInput(setB),U=parseSetInput(universe)
 const intersection=A.filter(x=>B.includes(x))
 const union=[...new Set([...A,...B])]
 const differenceAB=A.filter(x=>!B.includes(x))
 const differenceBA=B.filter(x=>!A.includes(x))
 const complementA=U.filter(x=>!A.includes(x))
 const complementB=U.filter(x=>!B.includes(x))
 const cartesian=A.flatMap(a=>B.map(b=>`(${a}, ${b})`))
 const operations={union:{label:'Unión A ∪ B',items:union,explain:'Elementos que pertenecen a A, a B o a ambos conjuntos.'},intersection:{label:'Intersección A ∩ B',items:intersection,explain:'Elementos que pertenecen simultáneamente a A y a B.'},ab:{label:'Diferencia A − B',items:differenceAB,explain:'Elementos que están en A, pero no pertenecen a B.'},ba:{label:'Diferencia B − A',items:differenceBA,explain:'Elementos que están en B, pero no pertenecen a A.'},ca:{label:'Complemento de A (Aᶜ)',items:complementA,explain:'Elementos del universo U que no pertenecen a A.'},cb:{label:'Complemento de B (Bᶜ)',items:complementB,explain:'Elementos del universo U que no pertenecen a B.'}}
 const selected=operations[operation]
 const validUniverse=[...new Set([...A,...B])].every(x=>U.includes(x))
 return <div className="logic-lab set-lab">
  <div className="logic-lab-heading"><button className="outline-btn" onClick={onBack}>← Volver a laboratorios</button><span className="lab-kicker">LABORATORIO 02 · CONJUNTOS</span><h2>Explorador de operaciones entre conjuntos</h2><p>Define tus conjuntos, ejecuta operaciones y verifica los elementos obtenidos.</p></div>
  <div className="logic-workspace set-workspace">
   <section className="panel logic-editor"><div className="panel-head"><div><h3>1. Define los conjuntos</h3><p>Escribe los elementos separados por comas. Se eliminan los repetidos.</p></div><span className="logic-step">ENTRADAS</span></div>
    <label className="logic-label">Conjunto A</label><input className="logic-expression-input" value={setA} onChange={e=>setSetA(e.target.value)} placeholder="Ej. 1, 2, 3, 4"/>
    <label className="logic-label">Conjunto B</label><input className="logic-expression-input" value={setB} onChange={e=>setSetB(e.target.value)} placeholder="Ej. 3, 4, 5, 6"/>
    <label className="logic-label">Universo U (para complementos)</label><input className="logic-expression-input" value={universe} onChange={e=>setUniverse(e.target.value)} placeholder="Ej. 1, 2, 3, 4, 5, 6, 7, 8"/>
    <div className="set-preview"><div><b>A</b><span>{A.length?`{ ${A.join(', ')} }`:'∅'}</span></div><div><b>B</b><span>{B.length?`{ ${B.join(', ')} }`:'∅'}</span></div><div><b>U</b><span>{U.length?`{ ${U.join(', ')} }`:'∅'}</span></div></div>
    {!validUniverse&&<div className="logic-message error-message">El universo U debe contener todos los elementos de A y B para representar correctamente los complementos.</div>}
    <div className="logic-examples"><span>Ejemplos rápidos:</span><button onClick={()=>{setSetA('a, b, c');setSetB('b, c, d');setUniverse('a, b, c, d, e')}}>Letras</button><button onClick={()=>{setSetA('1, 2, 3, 4');setSetB('3, 4, 5, 6');setUniverse('1, 2, 3, 4, 5, 6, 7, 8')}}>Números</button></div>
   </section>
   <section className="panel logic-result"><div className="panel-head"><div><h3>2. Resultado de la operación</h3><p>Selecciona la operación que deseas comprobar.</p></div><span className="logic-step">CÁLCULO</span></div>
    <div className="set-operation-grid">{Object.entries(operations).map(([key,item])=><button key={key} className={operation===key?'selected':''} onClick={()=>setOperation(key)}>{item.label}</button>)}</div>
    <div className="set-result-card"><small>{selected.label}</small><strong>{selected.items.length?`{ ${selected.items.join(', ')} }`:'∅'}</strong><span>{selected.items.length} elemento(s)</span></div>
    <p className="set-explanation">{selected.explain}</p>
    <div className="set-membership"><b>Comprobación de pertenencia</b>{[...new Set([...A,...B,...U])].slice(0,12).map(item=><div key={item}><span>{item}</span><small>A: {A.includes(item)?'Sí':'No'} · B: {B.includes(item)?'Sí':'No'} · Resultado: {selected.items.includes(item)?'Sí':'No'}</small></div>)}</div>
   </section>
  </div>
  <section className="panel logic-table-panel"><div className="logic-tabs"><button className={view==='operations'?'selected':''} onClick={()=>setView('operations')}>Representación visual</button><button className={view==='cartesian'?'selected':''} onClick={()=>setView('cartesian')}>Producto cartesiano</button></div>
   {view==='operations'?<><div className="panel-head"><div><h3>Diagrama de conjuntos</h3><p>Vista de los elementos compartidos y exclusivos de cada conjunto.</p></div></div><div className="set-venn"><div className="venn-circle venn-a"><b>A</b>{A.filter(x=>!B.includes(x)).map(x=><span key={x}>{x}</span>)}</div><div className="venn-circle venn-b"><b>B</b>{B.filter(x=>!A.includes(x)).map(x=><span key={x}>{x}</span>)}</div><div className="venn-intersection">{intersection.map(x=><span key={x}>{x}</span>)}</div></div><div className="set-legend"><span><i className="legend-a"/>Solo A</span><span><i className="legend-i"/>A ∩ B</span><span><i className="legend-b"/>Solo B</span></div></>:<><div className="panel-head"><div><h3>Producto cartesiano A × B</h3><p>Pares ordenados donde el primer elemento pertenece a A y el segundo a B.</p></div><span className="logic-step">{cartesian.length} PARES</span></div>{cartesian.length>100?<div className="logic-message error-message">El producto tiene más de 100 pares. Reduce los elementos para visualizarlo.</div>:<div className="cartesian-grid">{cartesian.map((pair,i)=><span key={i}>{pair}</span>)}</div>}<p className="set-explanation">|A × B| = |A| × |B| = {A.length} × {B.length} = <b>{cartesian.length}</b></p></>}
  </section>
  <div className="logic-help"><b>Conceptos clave</b><span>∪ Unión: A o B</span><span>∩ Intersección: A y B</span><span>− Diferencia: elementos exclusivos</span><span>ᶜ Complemento: elementos fuera del conjunto dentro de U</span><span>× Producto cartesiano: pares ordenados</span></div>
 </div>
}

function parseRelationPairs(source){
 const pairs=[]
 const pattern=/\(\s*([^,()]+?)\s*,\s*([^,()]+?)\s*\)/g
 let match
 while((match=pattern.exec(source))!==null){pairs.push([match[1].trim(),match[2].trim()])}
 const residue=source.replace(pattern,'').replace(/[\s,;]/g,'')
 if(residue)throw new Error('Usa pares ordenados con el formato (a,b), separados por comas.')
 return pairs.filter(([a,b])=>a&&b)
}
function RelationsLab({onBack}){
 const [elements,setElements]=useState('1, 2, 3')
 const [pairsText,setPairsText]=useState('(1,1), (2,2), (3,3), (1,2), (2,1)')
 const [tab,setTab]=useState('properties')
 const [notice,setNotice]=useState('')
 const [error,setError]=useState('')
 const A=parseSetInput(elements)
 let pairs=[],parseError=''
 try{pairs=[...new Map(parseRelationPairs(pairsText).map(pair=>[JSON.stringify(pair),pair])).values()]}catch(e){parseError=e.message}
 const outside=pairs.filter(([a,b])=>!A.includes(a)||!A.includes(b))
 const has=(a,b)=>pairs.some(([x,y])=>x===a&&y===b)
 const valid=!parseError&&!outside.length&&A.length>0
 const checks=valid?[
  {key:'reflexive',label:'Reflexiva',ok:A.every(a=>has(a,a)),detail:'Cada elemento se relaciona consigo mismo: (a,a).',missing:A.filter(a=>!has(a,a)).map(a=>`(${a}, ${a})`)},
  {key:'symmetric',label:'Simétrica',ok:pairs.every(([a,b])=>has(b,a)),detail:'Si (a,b) pertenece a R, también debe pertenecer (b,a).',missing:pairs.filter(([a,b])=>!has(b,a)).map(([a,b])=>`(${b}, ${a})`)},
  {key:'antisymmetric',label:'Antisimétrica',ok:!pairs.some(([a,b])=>a!==b&&has(b,a)),detail:'Si (a,b) y (b,a) están en R, entonces a debe ser igual a b.',missing:pairs.filter(([a,b])=>a!==b&&has(b,a)).map(([a,b])=>`(${a}, ${b}) y (${b}, ${a})`)},
  {key:'transitive',label:'Transitiva',ok:A.every(a=>A.every(b=>A.every(c=>!has(a,b)||!has(b,c)||has(a,c)))),detail:'Si (a,b) y (b,c) pertenecen a R, también debe estar (a,c).',missing:A.flatMap(a=>A.flatMap(b=>A.flatMap(c=>has(a,b)&&has(b,c)&&!has(a,c)?[`(${a}, ${b}) y (${b}, ${c}) requieren (${a}, ${c})`]:[])))},
 ]:[]
 const equivalence=valid&&checks.find(x=>x.key==='reflexive').ok&&checks.find(x=>x.key==='symmetric').ok&&checks.find(x=>x.key==='transitive').ok
 const partialOrder=valid&&checks.find(x=>x.key==='reflexive').ok&&checks.find(x=>x.key==='antisymmetric').ok&&checks.find(x=>x.key==='transitive').ok
 const classes=equivalence?A.map(a=>A.filter(b=>has(a,b))).filter((group,i,all)=>all.findIndex(g=>g.length===group.length&&g.every(x=>group.includes(x)))===i):[]
 const loadExample=(kind)=>{if(kind==='equivalence'){setElements('1, 2, 3, 4');setPairsText('(1,1), (2,2), (3,3), (4,4), (1,2), (2,1), (3,4), (4,3)')}else if(kind==='order'){setElements('1, 2, 3');setPairsText('(1,1), (2,2), (3,3), (1,2), (1,3), (2,3)')}else{setElements('1, 2, 3');setPairsText('(1,1), (2,2), (3,3), (1,2), (2,1)')}setError('');setNotice('Ejemplo cargado. Revisa las propiedades calculadas.')}
 const validate=()=>{if(!A.length){setError('Escribe al menos un elemento en el conjunto A.');setNotice('');return}if(parseError){setError(parseError);setNotice('');return}if(outside.length){setError(`Los pares contienen elementos que no están en A: ${outside.map(([a,b])=>`(${a}, ${b})`).join(', ')}`);setNotice('');return}setError('');setNotice(`Relación válida: ${pairs.length} pares ordenados distintos sobre un conjunto de ${A.length} elementos.`)}
 return <div className="logic-lab relations-lab">
  <div className="logic-lab-heading"><button className="outline-btn" onClick={onBack}>← Volver a laboratorios</button><span className="lab-kicker">LABORATORIO 03 · RELACIONES</span><h2>Constructor y analizador de relaciones</h2><p>Define un conjunto y una relación para comprobar sus propiedades con resultados verificables.</p></div>
  <div className="logic-workspace set-workspace">
   <section className="panel logic-editor"><div className="panel-head"><div><h3>1. Construye la relación</h3><p>La relación se define de A en A mediante pares ordenados.</p></div><span className="logic-step">ENTRADAS</span></div>
    <label className="logic-label">Conjunto A</label><input className="logic-expression-input" value={elements} onChange={e=>{setElements(e.target.value);setError('');setNotice('')}} placeholder="Ej. 1, 2, 3"/>
    <label className="logic-label">Pares ordenados de R</label><textarea className="logic-expression-input relation-textarea" value={pairsText} onChange={e=>{setPairsText(e.target.value);setError('');setNotice('')}} placeholder="Ej. (1,1), (1,2), (2,2)" rows={4}/>
    <div className="logic-examples relation-examples"><span>Ejemplos:</span><button onClick={()=>loadExample('equivalence')}>Equivalencia</button><button onClick={()=>loadExample('order')}>Orden</button><button onClick={()=>loadExample('custom')}>Simétrica</button></div>
    <div className="logic-actions"><button className="primary-btn" onClick={validate}>Validar relación <CheckCircle2 size={15}/></button><button className="outline-btn" onClick={()=>{setElements('');setPairsText('');setError('');setNotice('')}}>Limpiar</button></div>
    {error&&<div className="logic-message error-message">{error}</div>}{notice&&<div className="logic-message success-message">{notice}</div>}
    {parseError&&!error&&<div className="logic-message error-message">{parseError}</div>}
    {outside.length>0&&!error&&<div className="logic-message error-message">Hay pares con elementos fuera del conjunto A.</div>}
    <div className="relation-preview"><b>Vista de la relación</b><span>A = {'{'} {A.join(', ')} {'}'}</span><span>R = {'{'} {pairs.map(([a,b])=>`(${a}, ${b})`).join(', ')||'∅'} {'}'}</span><small>{pairs.length} par(es) · {new Set(pairs.map(p=>p.join('|'))).size} par(es) distintos</small></div>
   </section>
   <section className="panel logic-result"><div className="panel-head"><div><h3>2. Análisis de propiedades</h3><p>El sistema verifica cada condición de la relación.</p></div><span className="logic-step">ANÁLISIS</span></div>
    {!valid?<div className="logic-message error-message">Completa un conjunto y corrige los pares para obtener el análisis.</div>:<>
     <div className="relation-property-list">{checks.map(c=><div className="relation-property" key={c.key}><span className={c.ok?'property-ok':'property-no'}>{c.ok?'✓':'×'}</span><div><b>{c.label}</b><small>{c.detail}</small>{!c.ok&&c.missing.length>0&&<em>Contraejemplo: {c.missing.slice(0,3).join('; ')}{c.missing.length>3?'…':''}</em>}</div><strong className={c.ok?'property-ok-text':'property-no-text'}>{c.ok?'Sí':'No'}</strong></div>)}</div>
     <div className="relation-classification"><div><small>Relación de equivalencia</small><b className={equivalence?'property-ok-text':'property-no-text'}>{equivalence?'Sí cumple':'No cumple'}</b></div><div><small>Relación de orden parcial</small><b className={partialOrder?'property-ok-text':'property-no-text'}>{partialOrder?'Sí cumple':'No cumple'}</b></div></div>
    </>}
   </section>
  </div>
  <section className="panel logic-table-panel"><div className="logic-tabs"><button className={tab==='properties'?'selected':''} onClick={()=>setTab('properties')}>Matriz de relación</button><button className={tab==='classes'?'selected':''} onClick={()=>setTab('classes')}>Clases de equivalencia</button><button className={tab==='diagram'?'selected':''} onClick={()=>setTab('diagram')}>Representación dirigida</button></div>
   {tab==='properties'&&<><div className="panel-head"><div><h3>Matriz de la relación</h3><p>La celda contiene 1 si el par (fila, columna) pertenece a R; de lo contrario, contiene 0.</p></div></div>{valid?<div className="table-wrap"><table className="relation-matrix"><thead><tr><th>R</th>{A.map(a=><th key={a}>{a}</th>)}</tr></thead><tbody>{A.map(a=><tr key={a}><th>{a}</th>{A.map(b=><td key={b} className={has(a,b)?'matrix-one':'matrix-zero'}>{has(a,b)?'1':'0'}</td>)}</tr>)}</tbody></table></div>:<p className="empty">La matriz aparecerá cuando la relación sea válida.</p>}</>}
   {tab==='classes'&&<><div className="panel-head"><div><h3>Clases de equivalencia</h3><p>Se muestran únicamente cuando R cumple reflexividad, simetría y transitividad.</p></div></div>{equivalence?<div className="equivalence-classes">{classes.map((g,i)=><div key={i}><small>Clase de {g[0]}</small><b>{'{'} {g.join(', ')} {'}'}</b></div>)}</div>:<div className="logic-message error-message">La relación actual no es de equivalencia, por lo que no se pueden presentar clases de equivalencia.</div>}</>}
   {tab==='diagram'&&<><div className="panel-head"><div><h3>Representación dirigida</h3><p>Lista de flechas de la relación. Los pares (a,a) representan lazos.</p></div></div>{valid?<div className="relation-arrows">{A.map(a=><div key={a} className="relation-arrow-row"><b>{a}</b><span>→</span><div>{pairs.filter(([x])=>x===a).map(([x,y],i)=><span className="relation-arrow-chip" key={`${x}-${y}-${i}`}>{y}{x===y?' · lazo':''}</span>)}{!pairs.some(([x])=>x===a)&&<small>Sin flechas de salida</small>}</div></div>)}</div>:<p className="empty">La representación aparecerá cuando la relación sea válida.</p>}</>}
  </section>
  <div className="logic-help"><b>Conceptos clave</b><span>Reflexiva: contiene todos los pares (a,a).</span><span>Simétrica: cada (a,b) tiene su inverso (b,a).</span><span>Antisimétrica: no hay pares inversos entre elementos distintos.</span><span>Transitiva: de (a,b) y (b,c) se deduce (a,c).</span></div>
 </div>
}


function parseList(text){return [...new Set(text.split(',').map(x=>x.trim()).filter(Boolean))]}
function FunctionsLab({onBack}){
 const [domainText,setDomainText]=useState('1, 2, 3'),[codomainText,setCodomainText]=useState('1, 2, 3, 4'),[mapText,setMapText]=useState('1:1, 2:2, 3:3'),[secondText,setSecondText]=useState('1:2, 2:3, 3:4'),[tab,setTab]=useState('analysis')
 const A=parseList(domainText),B=parseList(codomainText)
 const parseMap=(t)=>t.split(',').map(x=>x.trim()).filter(Boolean).map(x=>{const a=x.split(':');if(a.length!==2||!a[0].trim()||!a[1].trim())throw Error('Usa el formato elemento:imagen, por ejemplo 1:2.');return [a[0].trim(),a[1].trim()]})
 let pairs=[],error=''
 try{
  if(!A.length||!B.length)throw Error('El dominio y el codominio deben contener al menos un elemento.')
  pairs=parseMap(mapText)
  if(pairs.length!==A.length||A.some(a=>pairs.filter(p=>p[0]===a).length!==1))throw Error('Cada elemento del dominio debe tener exactamente una imagen.')
  if(pairs.some(([a,b])=>!A.includes(a)||!B.includes(b)))throw Error('Todas las entradas deben pertenecer al dominio y todas las imágenes al codominio.')
  if(new Set(pairs.map(p=>p[0])).size!==pairs.length)throw Error('No repitas elementos del dominio.')
 }catch(e){error=e.message}
 const images=[...new Set(pairs.map(p=>p[1]))]
 const injective=!error&&images.length===A.length
 const surjective=!error&&B.every(b=>images.includes(b))
 const bijective=injective&&surjective
 const preimages=B.map(b=>({value:b,from:pairs.filter(p=>p[1]===b).map(p=>p[0])}))
 let composition=[],compositionError=''
 try{
  const g=parseMap(secondText)
  if(new Set(g.map(p=>p[0])).size!==g.length)throw Error('La función g no puede repetir elementos de entrada.')
  if(g.some(([x,y])=>!B.includes(x)))throw Error('Las entradas de g deben pertenecer al codominio de f.')
  if(images.some(value=>g.filter(p=>p[0]===value).length!==1))throw Error('g debe definir exactamente una imagen para cada elemento de la imagen de f: '+images.filter(value=>g.filter(p=>p[0]===value).length!==1).join(', ')+'.')
  composition=pairs.map(([x,y])=>[x,y,g.find(p=>p[0]===y)[1]])
 }catch(e){compositionError=e.message}
 return <div className="logic-lab"><div className="logic-lab-heading"><button className="outline-btn" onClick={onBack}>← Volver a laboratorios</button><span className="lab-kicker">LABORATORIO 04 · FUNCIONES</span><h2>Explorador de funciones</h2><p>Define una función entre conjuntos, analiza sus propiedades y calcula su composición.</p></div>
 <div className="logic-workspace set-workspace"><section className="panel logic-editor"><div className="panel-head"><div><h3>1. Define la función f: A → B</h3><p>Separa los elementos con comas y escribe cada correspondencia como origen:imagen.</p></div><span className="logic-step">ENTRADAS</span></div>
 <label className="logic-label">Dominio A</label><input className="logic-expression-input" value={domainText} onChange={e=>setDomainText(e.target.value)}/><label className="logic-label">Codominio B</label><input className="logic-expression-input" value={codomainText} onChange={e=>setCodomainText(e.target.value)}/><label className="logic-label">Correspondencias de f</label><textarea className="logic-expression-input relation-textarea" rows={3} value={mapText} onChange={e=>setMapText(e.target.value)}/>
 <div className="logic-examples"><span>Ejemplos:</span><button onClick={()=>{setDomainText('1, 2, 3');setCodomainText('a, b, c, d');setMapText('1:a, 2:b, 3:c')}}>Inyectiva</button><button onClick={()=>{setDomainText('1, 2, 3, 4');setCodomainText('a, b');setMapText('1:a, 2:a, 3:b, 4:b')}}>Sobreyectiva</button><button onClick={()=>{setDomainText('1, 2, 3');setCodomainText('a, b, c');setMapText('1:a, 2:b, 3:c')}}>Biyectiva</button></div>
 {error&&<div className="logic-message error-message">{error}</div>}<div className="logic-preview relation-preview"><b>Imagen y preimágenes</b>{!error&&<><span>Imagen de f = {'{'}{images.join(', ')}{'}'}</span>{preimages.map(item=><small key={item.value}>{item.value} ← {'{'}{item.from.join(', ')||'sin preimagen'}{'}'}</small>)}</>}</div></section>
 <section className="panel logic-result"><div className="panel-head"><div><h3>2. Análisis de la función</h3><p>Las propiedades se determinan con base en las correspondencias ingresadas.</p></div><span className="logic-step">RESULTADOS</span></div>{error?<div className="logic-message error-message">Corrige los datos para analizar la función.</div>:<><div className="relation-property-list">{[{label:'Inyectiva',ok:injective,detail:injective?'Elementos distintos del dominio tienen imágenes distintas.':'Al menos dos elementos del dominio comparten imagen.'},{label:'Sobreyectiva',ok:surjective,detail:surjective?'Todos los elementos del codominio tienen preimagen.':'Sin preimagen: '+B.filter(b=>!images.includes(b)).join(', ')},{label:'Biyectiva',ok:bijective,detail:bijective?'Es inyectiva y sobreyectiva al mismo tiempo.':'Debe cumplir simultáneamente inyectividad y sobreyectividad.'}].map(x=><div className="relation-property" key={x.label}><span className={x.ok?'property-ok':'property-no'}>{x.ok?'✓':'×'}</span><div><b>{x.label}</b><small>{x.detail}</small></div><strong className={x.ok?'property-ok-text':'property-no-text'}>{x.ok?'Sí':'No'}</strong></div>)}</div><div className="set-result-card"><small>Diagrama de correspondencia</small><div className="function-mapping-diagram"><div><b>Dominio A</b>{A.map(a=><span key={a}>{a}</span>)}</div><div className="mapping-arrows"><b>f</b>{pairs.map(([a,b])=><span key={a}>→</span>)}</div><div><b>Codominio B</b>{B.map(b=><span key={b} className={images.includes(b)?'':'mapping-unreached'}>{b}</span>)}</div></div><span>Los elementos atenuados del codominio no pertenecen a la imagen.</span></div></>}</section></div>
 <section className="panel logic-table-panel"><div className="logic-tabs"><button className={tab==='analysis'?'selected':''} onClick={()=>setTab('analysis')}>Tabla de correspondencias</button><button className={tab==='composition'?'selected':''} onClick={()=>setTab('composition')}>Composición g ∘ f</button></div>{tab==='analysis'?<><div className="panel-head"><div><h3>Pares ordenados</h3><p>Representación tabular de la función f.</p></div></div>{!error?<div className="table-wrap"><table><thead><tr><th>Elemento x</th><th>f(x)</th><th>Par ordenado</th></tr></thead><tbody>{pairs.map(([a,b])=><tr key={a}><td>{a}</td><td>{b}</td><td>({a}, {b})</td></tr>)}</tbody></table></div>:<p className="empty">La tabla aparecerá cuando los datos sean válidos.</p>}</>:<><div className="panel-head"><div><h3>Composición de funciones</h3><p>Define g y calcula g(f(x)). El dominio de g debe incluir la imagen de f.</p></div></div><label className="logic-label">Correspondencias de g (entrada:salida)</label><textarea className="logic-expression-input relation-textarea" rows={2} value={secondText} onChange={e=>setSecondText(e.target.value)}/>{compositionError?<div className="logic-message error-message">{compositionError}</div>:!error?<div className="table-wrap"><table><thead><tr><th>x</th><th>f(x)</th><th>g(f(x))</th></tr></thead><tbody>{composition.map(([a,b,c])=><tr key={a}><td>{a}</td><td>{b}</td><td>{c}</td></tr>)}</tbody></table></div>:<p className="empty">Primero define correctamente f.</p>}</>}</section></div>
}

function GraphLab({onBack}){
 const [verticesText,setVerticesText]=useState('A, B, C, D')
 const [edgesText,setEdgesText]=useState('A-B:2, A-C:5, B-C:1, B-D:4, C-D:2')
 const [directed,setDirected]=useState(false)
 const [weighted,setWeighted]=useState(true)
 const [start,setStart]=useState('A')
 const [tab,setTab]=useState('editor')
 const vertices=parseList(verticesText)
 let edges=[],error=''
 try{
  if(!vertices.length)throw Error('Agrega al menos un vértice.')
  const rawEdges=edgesText.split(',').map(x=>x.trim()).filter(Boolean)
  const seenEdges=new Set()
  edges=rawEdges.map(x=>{
   const m=x.match(/^([^\s-]+)\s*-\s*([^:\s]+)(?::\s*(-?\d+(?:\.\d+)?))?$/)
   if(!m)throw Error(`Arista no válida: ${x}. Usa A-B o A-B:3.`)
   const a=m[1],b=m[2]
   if(!vertices.includes(a)||!vertices.includes(b))throw Error(`Todos los extremos de ${x} deben existir en la lista de vértices.`)
   const supplied=m[3]!==undefined
   const weight=weighted?(supplied?Number(m[3]):1):1
   if(weighted&&weight<0)throw Error('Dijkstra requiere pesos no negativos. Corrige '+x+'.')
   const key=directed?`${a}->${b}`:[a,b].sort().join('--')
   if(seenEdges.has(key))throw Error(`La arista ${a}-${b} está repetida.`)
   seenEdges.add(key)
   return {a,b,w:weight}
  })
 }catch(e){error=e.message}
 const initial=vertices.includes(start)?start:vertices[0]
 const adj=Object.fromEntries(vertices.map(v=>[v,[]]))
 if(!error)edges.forEach(e=>{
  adj[e.a].push({v:e.b,w:e.w})
  if(!directed&&e.a!==e.b)adj[e.b].push({v:e.a,w:e.w})
 })
 const traverse=(mode)=>{
  const seen=new Set(),order=[],pending=initial?[initial]:[]
  while(pending.length){
   const v=mode==='BFS'?pending.shift():pending.pop()
   if(seen.has(v))continue
   seen.add(v);order.push(v)
   const next=(adj[v]||[]).map(x=>x.v).filter(x=>!seen.has(x))
   if(mode==='DFS')next.reverse()
   pending.push(...next)
  }
  return order
 }
 const shortest=()=>{
  const dist=Object.fromEntries(vertices.map(v=>[v,Infinity]))
  const previous={};dist[initial]=0
  const pending=new Set(vertices)
  while(pending.size){
   const u=[...pending].sort((a,b)=>dist[a]-dist[b])[0]
   pending.delete(u)
   if(dist[u]===Infinity)break
   for(const {v,w} of adj[u])if(dist[u]+w<dist[v]){dist[v]=dist[u]+w;previous[v]=u}
  }
  return vertices.map(v=>{
   const path=[];let current=v
   if(Number.isFinite(dist[v]))while(current!==undefined){path.unshift(current);current=previous[current]}
   return {v,d:dist[v],path}
  })
 }
 const matrix=vertices.map(a=>vertices.map(b=>adj[a]?.find(x=>x.v===b)?.w??0))
 return <div className="logic-lab">
  <div className="logic-lab-heading"><button className="outline-btn" onClick={onBack}>← Volver a laboratorios</button><span className="lab-kicker">LABORATORIO 05 · GRAFOS</span><h2>Editor y analizador de grafos</h2><p>Construye un grafo, consulta sus representaciones, realiza recorridos y calcula rutas mínimas.</p></div>
  <div className="logic-workspace set-workspace">
   <section className="panel logic-editor"><div className="panel-head"><div><h3>1. Construye tu grafo</h3><p>Vértices separados por comas. Aristas con formato A-B:2.</p></div><span className="logic-step">EDITOR</span></div>
    <label className="logic-label">Vértices</label><input className="logic-expression-input" value={verticesText} onChange={e=>setVerticesText(e.target.value)} placeholder="A, B, C, D"/>
    <label className="logic-label">Aristas</label><textarea className="logic-expression-input relation-textarea" rows={4} value={edgesText} onChange={e=>setEdgesText(e.target.value)} placeholder="A-B:2, B-C:3"/>
    <div className="logic-actions"><button className={'outline-btn '+(!directed?'selected':'')} onClick={()=>setDirected(false)}>No dirigido</button><button className={'outline-btn '+(directed?'selected':'')} onClick={()=>setDirected(true)}>Dirigido</button><button className={'outline-btn '+(weighted?'selected':'')} onClick={()=>setWeighted(!weighted)}>Ponderado: {weighted?'Sí':'No'}</button></div>
    <label className="logic-label">Vértice inicial</label><select className="logic-expression-input" value={initial||''} onChange={e=>setStart(e.target.value)}>{vertices.map(v=><option key={v} value={v}>{v}</option>)}</select>
    {error&&<div className="logic-message error-message">{error}</div>}
    <div className="relation-preview"><b>Resumen</b><span>|V| = {vertices.length} vértices</span><span>|E| = {edges.length} aristas</span><small>{directed?'Grafo dirigido':'Grafo no dirigido'} · {weighted?'Ponderado':'No ponderado'}</small></div>
   </section>
   <section className="panel logic-result"><div className="panel-head"><div><h3>2. Representación del grafo</h3><p>Consulta las conexiones de cada vértice.</p></div><span className="logic-step">GRAFO</span></div>
    {error?<div className="logic-message error-message">Corrige las entradas para analizar el grafo.</div>:<div className="graph-visual">{vertices.map(v=><div className="graph-node" key={v}>{v}<small>{(adj[v]||[]).map(x=>`${directed?'→':''}${x.v}${weighted?` (${x.w})`:''}`).join(' · ')||'Sin conexiones'}</small></div>)}</div>}
    <div className="logic-tabs"><button className={tab==='editor'?'selected':''} onClick={()=>setTab('editor')}>Recorridos</button><button className={tab==='matrix'?'selected':''} onClick={()=>setTab('matrix')}>Matriz</button><button className={tab==='list'?'selected':''} onClick={()=>setTab('list')}>Lista de adyacencia</button><button className={tab==='paths'?'selected':''} onClick={()=>setTab('paths')}>Rutas mínimas</button></div>
    {!error&&tab==='editor'&&<div className="relation-classification"><div><small>Anchura (BFS)</small><b>{traverse('BFS').join(' → ')||'—'}</b></div><div><small>Profundidad (DFS)</small><b>{traverse('DFS').join(' → ')||'—'}</b></div><p className="helper-note">Los recorridos comienzan en {initial} y visitan los vértices alcanzables desde ese punto.</p></div>}
    {!error&&tab==='matrix'&&<div className="table-wrap"><table className="relation-matrix"><thead><tr><th>V</th>{vertices.map(v=><th key={v}>{v}</th>)}</tr></thead><tbody>{vertices.map((v,i)=><tr key={v}><th>{v}</th>{matrix[i].map((n,j)=><td key={j}>{n}</td>)}</tr>)}</tbody></table><p className="helper-note">Cada celda muestra el peso de la arista. Un 0 indica que no existe conexión; en grafos no ponderados, 1 indica conexión.</p></div>}
    {!error&&tab==='list'&&<div className="relation-arrows">{vertices.map(v=><div className="relation-arrow-row" key={v}><b>{v}</b><span>:</span><div>{(adj[v]||[]).length?(adj[v]||[]).map(x=><span className="relation-arrow-chip" key={`${v}-${x.v}`}>{x.v}{weighted?` (${x.w})`:''}</span>):<small>Sin vecinos</small>}</div></div>)}</div>}
    {!error&&tab==='paths'&&<div className="table-wrap"><p className="helper-note">{weighted?'Se utiliza el algoritmo de Dijkstra.':'En un grafo no ponderado, cada arista tiene costo 1.'}</p><table><thead><tr><th>Destino</th><th>Costo mínimo</th><th>Ruta</th></tr></thead><tbody>{shortest().map(x=><tr key={x.v}><td>{x.v}</td><td>{Number.isFinite(x.d)?x.d:'∞'}</td><td>{x.path.join(' → ')||'Sin ruta'}</td></tr>)}</tbody></table></div>}
   </section>
  </div>
  <div className="logic-help"><b>Conceptos clave</b><span>Vértice: cada nodo del grafo.</span><span>Arista: conexión entre dos vértices.</span><span>BFS: recorre primero los vecinos más cercanos.</span><span>DFS: explora una rama antes de retroceder.</span><span>Dijkstra: calcula rutas de costo mínimo con pesos no negativos.</span></div>
 </div>
}

function TreeLab({onBack}){
 const [values,setValues]=useState('8, 3, 10, 1, 6, 14, 4, 7, 13'),[search,setSearch]=useState('6'),[mode,setMode]=useState('AVL'),[tree,setTree]=useState(null),[message,setMessage]=useState('Inserta números para construir el árbol.')
 const height=n=>n?1+Math.max(height(n.left),height(n.right)):0
 const rotateRight=y=>{const x=y.left,t=x.right;x.right=y;y.left=t;return x}
 const rotateLeft=x=>{const y=x.right,t=y.left;y.left=x;x.right=t;return y}
 const balance=n=>n?height(n.left)-height(n.right):0
 const insert=(node,key)=>{if(!node)return {key,left:null,right:null};if(key<node.key)node.left=insert(node.left,key);else if(key>node.key)node.right=insert(node.right,key);else return node;if(mode==='AVL'){const b=balance(node);if(b>1&&key<node.left.key)return rotateRight(node);if(b< -1&&key>node.right.key)return rotateLeft(node);if(b>1&&key>node.left.key){node.left=rotateLeft(node.left);return rotateRight(node)}if(b< -1&&key<node.right.key){node.right=rotateRight(node.right);return rotateLeft(node)}}return node}
 const build=()=>{try{const nums=values.split(/[ ,;]+/).filter(Boolean).map(Number);if(!nums.length||nums.some(n=>!Number.isFinite(n)))throw Error('Escribe números válidos separados por comas.');let root=null;nums.forEach(n=>root=insert(root,n));setTree(root);setMessage(`Árbol construido con ${nums.length} valores. Los duplicados se ignoran.`)}catch(e){setMessage(e.message)}}
 const walk=(n,type,out=[])=>{if(!n)return out;if(type==='Preorden')out.push(n.key);walk(n.left,type,out);if(type==='Inorden')out.push(n.key);walk(n.right,type,out);if(type==='Postorden')out.push(n.key);return out}
 const find=(n,k)=>!n?false:n.key===k?true:k<n.key?find(n.left,k):find(n.right,k)
 const removeNode=(node,key)=>{if(!node)return null;if(key<node.key)node.left=removeNode(node.left,key);else if(key>node.key)node.right=removeNode(node.right,key);else{if(!node.left)return node.right;if(!node.right)return node.left;let successor=node.right;while(successor.left)successor=successor.left;node.key=successor.key;node.right=removeNode(node.right,successor.key)}if(mode==='AVL'){const b=balance(node);if(b>1&&balance(node.left)>=0)return rotateRight(node);if(b>1&&balance(node.left)<0){node.left=rotateLeft(node.left);return rotateRight(node)}if(b< -1&&balance(node.right)<=0)return rotateLeft(node);if(b< -1&&balance(node.right)>0){node.right=rotateRight(node.right);return rotateLeft(node)}}return node}
 const removeValue=()=>{const k=Number(search);if(!Number.isFinite(k)||!search.trim()){setMessage('Escribe un valor numérico para eliminar.');return}if(!tree||!find(tree,k)){setMessage(`El valor ${k} no existe en el árbol.`);return}setTree(removeNode(tree,k));setMessage(`Se eliminó ${k}; el árbol se ajustó según el modo seleccionado.`)}
 const render=(n)=>n?<div className="tree-node-wrap"><div className="graph-node tree-node">{n.key}<small>{mode==='AVL'?`BF ${balance(n)}`:''}</small></div>{(n.left||n.right)&&<div className="tree-children"><div>{n.left?render(n.left):<span className="tree-empty">·</span>}</div><div>{n.right?render(n.right):<span className="tree-empty">·</span>}</div></div>}</div>:null
 return <div className="logic-lab"><div className="logic-lab-heading"><button className="outline-btn" onClick={onBack}>← Volver a laboratorios</button><span className="lab-kicker">LABORATORIO 06 · ÁRBOLES</span><h2>Constructor de árboles binarios</h2><p>Inserta valores, busca elementos y observa los recorridos y el balance del árbol.</p></div><div className="logic-workspace set-workspace"><section className="panel logic-editor"><div className="panel-head"><div><h3>1. Datos del árbol</h3><p>Valores numéricos separados por comas.</p></div><span className="logic-step">EDITOR</span></div><label className="logic-label">Valores</label><textarea className="logic-expression-input" rows={3} value={values} onChange={e=>setValues(e.target.value)}/><label className="logic-label">Tipo de inserción</label><select className="logic-expression-input" value={mode} onChange={e=>setMode(e.target.value)}><option>AVL</option><option>ABB</option></select><button className="primary-btn" onClick={build}>Construir árbol</button><label className="logic-label">Buscar o eliminar valor</label><input className="logic-expression-input" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Ej. 6"/><button className="outline-btn" onClick={()=>setMessage(search.trim()&&Number.isFinite(Number(search))?(find(tree,Number(search))?`El ${search} sí está en el árbol.`:`El ${search} no se encontró.`):'Escribe un número para buscar.')}>Buscar</button><button className="outline-btn" onClick={removeValue}>Eliminar valor</button><div className="logic-message">{message}</div>{tree&&<div className="relation-preview"><b>Resultado de búsqueda</b><span>{search.trim()!==''&&Number.isFinite(Number(search))?(find(tree,Number(search))?`El ${search} sí está en el árbol.`:`El ${search} no se encontró.`):'Escribe un número para buscar.'}</span><small>Altura: {height(tree)} niveles · {mode==='AVL'?'Balance AVL automático':'Árbol binario de búsqueda'}</small></div>}</section><section className="panel logic-result"><div className="panel-head"><div><h3>2. Visualización</h3><p>Los nodos muestran su factor de balance cuando usas AVL.</p></div><span className="logic-step">ÁRBOL</span></div>{tree?<div className="tree-canvas">{render(tree)}</div>:<p className="helper-note">Construye el árbol para visualizar sus nodos.</p>}{tree&&<><div className="logic-tabs"><span className="selected">Recorridos</span></div><div className="relation-classification">{['Preorden','Inorden','Postorden'].map(t=><div key={t}><small>{t}</small><b>{walk(tree,t).join(' → ')}</b></div>)}</div><p className="helper-note">El árbol se reconstruye con los valores del editor. En modo AVL se aplican rotaciones simples y dobles durante la inserción para mantener el balance.</p></>}</section></div><div className="logic-help"><b>Conceptos clave</b><span>ABB: los menores van a la izquierda y los mayores a la derecha.</span><span>AVL: árbol binario de búsqueda autoequilibrado.</span><span>Factor de balance: altura izquierda menos altura derecha.</span><span>Recorridos: preorden, inorden y postorden.</span></div></div>
}
function CountLab({onBack}){
 const [n,setN]=useState('5'),[r,setR]=useState('3'),[kind,setKind]=useState('Combinación'),[show,setShow]=useState(false)
 const fact=x=>{let z=1;for(let i=2;i<=x;i++)z*=i;return z}
 const N=Number(n),R=Number(r),valid=Number.isInteger(N)&&Number.isInteger(R)&&N>=0&&R>=0&&R<=N&&N<=170
 const result=valid?(kind==='Permutación'?fact(N)/fact(N-R):fact(N)/(fact(R)*fact(N-R))):null
 const cases=valid&&N<=10&&R<=N?(()=>{const arr=Array.from({length:N},(_,i)=>i+1),out=[];const rec=(cur,left)=>{if(out.length>=1000)return;if(cur.length===R){out.push(cur);return}for(let i=0;i<left.length&&out.length<1000;i++)rec([...cur,left[i]],kind==='Permutación'?left.filter((_,j)=>j!==i):left.slice(i+1))};rec([],arr);return out})():[]
 return <div className="logic-lab"><div className="logic-lab-heading"><button className="outline-btn" onClick={onBack}>← Volver a laboratorios</button><span className="lab-kicker">LABORATORIO 07 · CONTEO</span><h2>Calculadora de permutaciones y combinaciones</h2><p>Calcula arreglos posibles y genera casos cuando el tamaño permite mostrarlos.</p></div><div className="logic-workspace set-workspace"><section className="panel logic-editor"><div className="panel-head"><div><h3>1. Parámetros</h3><p>Define el total de elementos y los que seleccionarás.</p></div><span className="logic-step">DATOS</span></div><label className="logic-label">Tipo de conteo</label><select className="logic-expression-input" value={kind} onChange={e=>{setKind(e.target.value);setShow(false)}}><option>Permutación</option><option>Combinación</option></select><label className="logic-label">Total de elementos (n)</label><input className="logic-expression-input" type="number" min="0" max="170" value={n} onChange={e=>{setN(e.target.value);setShow(false)}}/><label className="logic-label">Elementos seleccionados (r)</label><input className="logic-expression-input" type="number" min="0" value={r} onChange={e=>{setR(e.target.value);setShow(false)}}/><p className="helper-note">{kind==='Permutación'?'El orden importa. Fórmula: n! / (n − r)!':'El orden no importa. Fórmula: n! / [r!(n − r)!]'}</p>{!valid&&<div className="logic-message error-message">Usa enteros: 0 ≤ r ≤ n ≤ 170.</div>}</section><section className="panel logic-result"><div className="panel-head"><div><h3>2. Resultado</h3><p>Valor calculado a partir de la fórmula.</p></div><span className="logic-step">CÁLCULO</span></div>{valid?<><div className="metric-card"><span>{kind}</span><strong>{result.toLocaleString('es-MX',{maximumFractionDigits:0})}</strong><small>{kind==='Permutación'?`P(${N}, ${R})`:`C(${N}, ${R})`}</small></div><div className="relation-preview"><b>Desarrollo</b><span>n! = {fact(N).toLocaleString('es-MX')}</span><span>r! = {fact(R).toLocaleString('es-MX')}</span><span>(n − r)! = {fact(N-R).toLocaleString('es-MX')}</span></div><button className="outline-btn" onClick={()=>setShow(!show)} disabled={N>10}> {show?'Ocultar':'Generar'} casos {N>10?'(disponible para n ≤ 10)':''}</button>{show&&<div className="case-list">{cases.slice(0,100).map((c,i)=><span key={i}>{c.join(kind==='Permutación'?' → ':' , ')}</span>)}{cases.length>100&&<small>Se muestran los primeros 100 de {cases.length} casos.</small>}</div>}</>:<p className="helper-note">Introduce parámetros válidos para calcular el resultado.</p>}</section></div><div className="logic-help"><b>Interpretación</b><span>Permutación: cada orden diferente cuenta como un caso distinto.</span><span>Combinación: los mismos elementos en distinto orden cuentan una sola vez.</span></div></div>
}
function RecurrenceLab({onBack}){
 const [kind,setKind]=useState('Fibonacci'),[a,setA]=useState('2'),[b,setB]=useState('3'),[c,setC]=useState('1'),[d,setD]=useState('1'),[terms,setTerms]=useState('10')
 const count=Number(terms),valid=Number.isInteger(count)&&count>=1&&count<=30
 const seq=useMemo(()=>{if(!valid)return [];const x=Number(a),y=Number(b),m=Number(c),k=Number(d),out=[x];if(count>1)out.push(y);for(let i=2;i<count;i++){if(kind==='Fibonacci')out.push(out[i-1]+out[i-2]);else if(kind==='Lineal')out.push(m*out[i-1]+k);else out.push(out[i-1]+m*i+k)}return out},[kind,a,b,c,d,count,valid])
 return <div className="logic-lab"><div className="logic-lab-heading"><button className="outline-btn" onClick={onBack}>← Volver a laboratorios</button><span className="lab-kicker">LABORATORIO 08 · RECURRENCIAS</span><h2>Explorador de relaciones de recurrencia</h2><p>Define condiciones iniciales, calcula términos y observa cómo evoluciona la sucesión.</p></div><div className="logic-workspace set-workspace"><section className="panel logic-editor"><div className="panel-head"><div><h3>1. Define la recurrencia</h3><p>Selecciona un modelo y sus parámetros.</p></div><span className="logic-step">MODELO</span></div><label className="logic-label">Tipo de recurrencia</label><select className="logic-expression-input" value={kind} onChange={e=>setKind(e.target.value)}><option>Fibonacci</option><option>Lineal</option><option>Aritmética</option></select><div className="form-row"><label>Valor inicial a₀<input className="logic-expression-input" type="number" value={a} onChange={e=>setA(e.target.value)}/></label>{kind!=='Aritmética'&&<label>Valor inicial a₁<input className="logic-expression-input" type="number" value={b} onChange={e=>setB(e.target.value)}/></label>}</div>{kind!=='Fibonacci'&&<><label className="logic-label">Coeficiente / diferencia (c)</label><input className="logic-expression-input" type="number" value={c} onChange={e=>setC(e.target.value)}/><label className="logic-label">Constante (d)</label><input className="logic-expression-input" type="number" value={d} onChange={e=>setD(e.target.value)}/></>}<label className="logic-label">Número de términos (1 a 30)</label><input className="logic-expression-input" type="number" min="1" max="30" value={terms} onChange={e=>setTerms(e.target.value)}/><p className="helper-note">{kind==='Fibonacci'?'aₙ = aₙ₋₁ + aₙ₋₂':kind==='Lineal'?'aₙ = c · aₙ₋₁ + d':'aₙ = aₙ₋₁ + c · n + d'}</p></section><section className="panel logic-result"><div className="panel-head"><div><h3>2. Secuencia calculada</h3><p>Valores obtenidos de forma iterativa.</p></div><span className="logic-step">RESULTADOS</span></div>{valid?<><div className="sequence-grid">{seq.map((v,i)=><div className="sequence-item" key={i}><small>a{i}</small><b>{Number(v.toFixed(6))}</b></div>)}</div><div className="sequence-bars">{seq.map((v,i)=><div key={i} title={`a${i} = ${v}`} style={{height:`${Math.max(8,Math.min(100,Math.abs(v)/(Math.max(1,...seq.map(Math.abs)))*100))}%`}}><small>{i}</small></div>)}</div><p className="helper-note">Se muestran {seq.length} términos. La gráfica escala los valores según su magnitud absoluta.</p></>:<div className="logic-message error-message">El número de términos debe estar entre 1 y 30.</div>}</section></div><div className="logic-help"><b>Conceptos clave</b><span>Una recurrencia define un término usando uno o varios términos anteriores.</span><span>Las condiciones iniciales determinan el comienzo de la sucesión.</span><span>La tabla y la gráfica permiten observar patrones de crecimiento.</span></div></div>
}
function minimizeBoolean(vars,rows){
 const minterms=rows.map((r,i)=>r.result?i:null).filter(x=>x!==null)
 if(!minterms.length)return '0 (Falso)'
 if(minterms.length===rows.length)return '1 (Verdadero)'
 let current=minterms.map(n=>n.toString(2).padStart(vars.length,'0')),primes=new Set()
 while(current.length){const used=new Set(),next=new Set();for(let i=0;i<current.length;i++)for(let j=i+1;j<current.length;j++){let diff=-1,count=0;for(let k=0;k<vars.length;k++)if(current[i][k]!==current[j][k]){diff=k;count++}if(count===1){used.add(current[i]);used.add(current[j]);next.add(current[i].slice(0,diff)+'-'+current[i].slice(diff+1))}}current.forEach(t=>{if(!used.has(t))primes.add(t)});if(!next.size)break;current=[...next]}
 const covers=(term,n)=>{const bits=n.toString(2).padStart(vars.length,'0');return term.split('').every((c,i)=>c==='-'||c===bits[i])}
 const uncovered=new Set(minterms),chosen=[]
 while(uncovered.size){let best=null,bestCover=[];for(const term of primes){const cover=[...uncovered].filter(n=>covers(term,n));if(cover.length>bestCover.length){best=term;bestCover=cover}}if(!best)break;chosen.push(best);bestCover.forEach(n=>uncovered.delete(n))}
 return chosen.map(term=>{const literals=term.split('').map((bit,i)=>bit==='-'?null:bit==='1'?vars[i]:`¬${vars[i]}`).filter(Boolean);return literals.length?`(${literals.join(' ∧ ')})`:'1'}).join(' ∨ ')
}
function BooleanLab({onBack}){
 const [expr,setExpr]=useState('(P ∧ Q) ∨ ¬R'),[error,setError]=useState(''),[ast,setAst]=useState(null),[simplify,setSimplify]=useState(false),[minimized,setMinimized]=useState('')
 const calculate=()=>{try{const tree=parseLogic(expr);const vars=logicVariables(tree);if(vars.length>5)throw Error('Usa máximo cinco variables para generar la tabla.');const data=Array.from({length:2**vars.length},(_,i)=>{const values={};vars.forEach((v,j)=>{values[v]=Boolean(i & (1 << (vars.length-j-1))) });return {values,result:evaluateLogic(tree,values)}});setAst({tree,vars});setMinimized(minimizeBoolean(vars,data));setError('');setSimplify(false)}catch(e){setAst(null);setError(e.message)}}
 const rows=ast?Array.from({length:2**ast.vars.length},(_,i)=>{const vals={};ast.vars.forEach((v,j)=>{vals[v]=Boolean(i & (1 << (ast.vars.length-j-1))) });return {vals,result:evaluateLogic(ast.tree,vals)}}):[]
 const ones=rows.filter(x=>x.result).length,zeros=rows.length-ones
 return <div className="logic-lab"><div className="logic-lab-heading"><button className="outline-btn" onClick={onBack}>← Volver a laboratorios</button><span className="lab-kicker">LABORATORIO 09 · ÁLGEBRA BOOLEANA</span><h2>Analizador de expresiones booleanas</h2><p>Evalúa expresiones, genera tablas de verdad y consulta una forma simplificada equivalente.</p></div><div className="logic-workspace set-workspace"><section className="panel logic-editor"><div className="panel-head"><div><h3>1. Expresión booleana</h3><p>Usa P, Q, R y los operadores lógicos.</p></div><span className="logic-step">EDITOR</span></div><label className="logic-label">Expresión</label><input className="logic-expression-input" value={expr} onChange={e=>setExpr(e.target.value)}/><div className="logic-actions">{['∧','∨','¬','→','↔','(',')'].map(op=><button className="outline-btn" key={op} onClick={()=>setExpr(v=>v+` ${op} `)}>{op}</button>)}</div><button className="primary-btn" onClick={calculate}>Evaluar expresión</button>{error&&<div className="logic-message error-message">{error}</div>}{ast&&<div className="relation-preview"><b>Clasificación</b><span>{ones===rows.length?'Tautología':zeros===rows.length?'Contradicción':'Contingencia'}</span><small>{ones} resultados verdaderos · {zeros} falsos</small></div>}</section><section className="panel logic-result"><div className="panel-head"><div><h3>2. Tabla de verdad</h3><p>Evaluación para todas las combinaciones.</p></div><span className="logic-step">TABLA</span></div>{ast?<><div className="table-wrap"><table><thead><tr>{ast.vars.map(v=><th key={v}>{v}</th>)}<th>Resultado</th></tr></thead><tbody>{rows.map((r,i)=><tr key={i}>{ast.vars.map(v=><td key={v}>{r.vals[v]?'V':'F'}</td>)}<td><b>{r.result?'V':'F'}</b></td></tr>)}</tbody></table></div><button className="outline-btn" onClick={()=>setSimplify(!simplify)}>{simplify?'Ocultar':'Mostrar'} forma canónica equivalente</button>{simplify&&<div className="relation-preview"><b>Forma simplificada (suma de productos)</b><span>{minimized}</span><small>Esta forma canónica produce exactamente la misma tabla de verdad que la expresión original.</small></div>}<div className="logic-tree-wrap"><b>Representación estructural de compuertas</b><LogicTree node={ast.tree}/></div></>:<p className="helper-note">Escribe una expresión válida y presiona Evaluar.</p>}</section></div><div className="logic-help"><b>Compuertas lógicas</b><span>AND (∧): verdadero si ambas entradas son verdaderas.</span><span>OR (∨): verdadero si al menos una entrada es verdadera.</span><span>NOT (¬): invierte el valor lógico.</span><span>La simplificación se obtiene agrupando minterms equivalentes; conserva la misma tabla de verdad.</span></div></div>
}


function App(){
 const [authenticated,setAuthenticated]=useState(false),[role,setRole]=useState(''),[page,setPage]=useState('Resumen'),[activeLab,setActiveLab]=useState(''),[students,setStudents]=useState([]),[practiceList,setPracticeList]=useState([]),[query,setQuery]=useState(''),[group,setGroup]=useState('Todos los grupos'),[modal,setModal]=useState(false),[edit,setEdit]=useState(null),[practice,setPractice]=useState(newPractice()),[toast,setToast]=useState(''),[adminTab,setAdminTab]=useState('Asignaturas'),[accounts,setAccounts]=useState([]),[accountModal,setAccountModal]=useState(false),[newAccount,setNewAccount]=useState({name:'',email:'',role:'Docente',password:''}),[adminSettings,setAdminSettings]=useState({registration:false,notifications:true,maintenance:false})
 const [user,setUser]=useState(null),[groups,setGroups]=useState([]),[catalog,setCatalog]=useState({subjects:[],periods:[],groups:[]}),[myTasks,setMyTasks]=useState([]),[myMetrics,setMyMetrics]=useState(null),[booting,setBooting]=useState(!!getToken()),[session,setSession]=useState(null),snapRef=useRef(null),lastEv=useRef(0)
 const currentNav=role==='Estudiante'?studentNav:role==='Administrador'?adminNav:nav
 const filtered=useMemo(()=>students.filter(s=>(s.name+s.email).toLowerCase().includes(query.toLowerCase())&&(group==='Todos los grupos'||s.group===group)),[students,query,group])
 const notify=(m)=>{setToast(m);setTimeout(()=>setToast(''),2400)}
 const openEdit=(s)=>{setEdit(s);setStudents(students.map(x=>x.id===s.id?s:x));notify('Puedes editar los datos desde la tabla')}
 const deleteStudent=()=>{notify('Solo el administrador puede dar de baja estudiantes de un grupo')}
 const doLogout=()=>{clearToken();setUser(null);setAuthenticated(false);setRole('');setPage('Resumen');setStudents([]);setPracticeList([]);setAccounts([]);setGroups([]);setMyTasks([]);setMyMetrics(null);setSession(null);setActiveLab('')}
 const enter=(u)=>{setUser(u);const r=ROLE_LABEL[u.role];setRole(r);setPage(r==='Administrador'?'Resumen':r==='Docente'?'Resumen y métricas':'Mi resumen');setAuthenticated(true)}
 const loadAdmin=async()=>{
  const [us,subjects,periods,gs]=await Promise.all([api.get('/users?limit=500'),api.get('/subjects'),api.get('/periods'),api.get('/groups')])
  setAccounts(us.map(x=>({id:x.id,name:x.full_name,email:x.email,role:ROLE_LABEL[x.role],status:x.is_active?'Activo':'Inactivo'})))
  setCatalog({subjects,periods,groups:gs})
 }
 const loadTeacher=async()=>{
  const gs=await api.get('/groups')
  const gl=gs.map(g=>({id:g.id,label:g.name}))
  setGroups(gl)
  const [assigns,...perGroup]=await Promise.all([api.get('/assignments'),...gs.map(g=>Promise.all([api.get(`/groups/${g.id}/students`),api.get(`/metrics/groups/${g.id}`)]))])
  const studs=[],sizeOf={},doneOf={}
  perGroup.forEach(([list,gm],i)=>{
   sizeOf[gs[i].id]=list.length
   gm.by_assignment.forEach(r=>{doneOf[r.assignment_id]=Math.round((r.completion_pct||0)/100*list.length)})
   const rowOf=Object.fromEntries(gm.students.map(r=>[r.student_id,r]))
   list.forEach(s=>{const r=rowOf[s.id],st=r?.stats,prog=Math.round(r?.progress_pct||0)
    studs.push({id:s.id,name:s.full_name,email:s.email,group:gl[i].label,attendance:prog,score:st?.avg_score_pct!=null?st.avg_score_pct/10:0,attempts:st?.attempts_total||0,success:st?.success_rate_pct,status:prog>=100?'Entregado':(st?.attempts_total?'En progreso':'Pendiente')})})
  })
  setStudents(studs)
  setPracticeList(assigns.map(a=>({id:a.id,title:a.practice.title,topic:LAB_LABEL[a.practice.activities[0]?.lab_key]||'—',group:gl.find(g=>g.id===a.group_id)?.label||'',due:fmtDate(a.due_date),assigned:sizeOf[a.group_id]||0,done:doneOf[a.id]||0,state:'Activa'})))
 }
 const loadStudent=async(u)=>{
  const [assigns,attempts,met,gs]=await Promise.all([api.get('/assignments'),api.get('/attempts?limit=500'),api.get(`/metrics/students/${u.id}`),api.get('/groups')])
  setGroups(gs.map(g=>({id:g.id,label:g.name})))
  setMyMetrics(met)
  setMyTasks(assigns.map(a=>{
   const acts=a.practice.activities,mine=attempts.filter(t=>t.assignment_id===a.id),subm=mine.filter(t=>t.status==='enviado')
   const activities=acts.map(x=>({id:x.id,title:x.title,lab_key:x.lab_key,ok:subm.some(t=>t.activity_id===x.id&&t.success),used:mine.filter(t=>t.activity_id===x.id).length,open:mine.some(t=>t.activity_id===x.id&&t.status==='en_progreso')}))
   const completed=activities.length>0&&activities.every(x=>x.ok||x.used>=a.max_attempts)
   const best=subm.length?Math.max(...subm.map(t=>t.score/t.max_score*10)):null
   return {id:a.id,title:a.practice.title,topic:LAB_LABEL[acts[0]?.lab_key]||'—',labTitle:LAB_LABEL[acts[0]?.lab_key],due:fmtDate(a.due_date),attempts:a.max_attempts,used:mine.length,activities,status:completed?'Completada':'Pendiente',score:best!=null?best.toFixed(1):'—'}
  }))
 }
 useEffect(()=>{if(!getToken()){setBooting(false);return}api.get('/auth/me').then(enter).catch(()=>clearToken()).finally(()=>setBooting(false))},[])
 useEffect(()=>{if(!user)return;const f=user.role==='admin'?loadAdmin():user.role==='docente'?loadTeacher():loadStudent(user);f.catch(e=>{if(e.status===401)doLogout();else notify(e.message)})},[user?.id])
 const savePractice=async()=>{
  if(!practice.title.trim()){notify('Escribe el título de la práctica');return}
  const g=groups.find(x=>x.label===(practice.group||groups[0]?.label))
  if(!g){notify('No tienes grupos asignados');return}
  try{
   const p=await api.post('/practices',{title:practice.title.trim(),description:practice.description||null,activities:[{title:practice.topic,lab_key:LAB_KEY[practice.topic]}]})
   await api.post(`/practices/${p.id}/assignments`,{group_id:g.id,due_date:practice.due?new Date(practice.due+'T23:59:00').toISOString():null,max_attempts:Number(practice.attempts)||2})
   setModal(false);setPractice(newPractice());notify('Práctica creada y asignada correctamente');await loadTeacher()
  }catch(e){notify(e.message)}
 }
 const saveAccount=async()=>{
  try{await api.post('/users',{email:newAccount.email.trim(),full_name:newAccount.name.trim(),password:newAccount.password,role:ROLE_KEY[newAccount.role]});setNewAccount({name:'',email:'',role:'Docente',password:''});setAccountModal(false);notify('Cuenta creada');await loadAdmin()}catch(e){notify(e.message)}
 }
 const removeAccount=async(a)=>{try{await api.del(`/users/${a.id}`);notify('Cuenta dada de baja');await loadAdmin()}catch(e){notify(e.message)}}
 const logEvent=(type,payload={},s=session)=>{if(!s)return;api.post('/events',{event_type:type,lab_key:s.labKey,attempt_id:s.attemptId,payload}).catch(()=>{})}
 const startPractice=async(task,act)=>{
  const g=GRADED[act.lab_key]
  if(!g){notify('Esta actividad aún no tiene evaluación automática');return}
  try{
   const at=await api.post('/attempts/start',{assignment_id:task.id,activity_id:act.id})
   const t=g.tasks[(at.attempt_number-1+act.id)%g.tasks.length]
   const s={attemptId:at.id,attemptNumber:at.attempt_number,maxAttempts:task.attempts,maxScore:at.max_score,labKey:act.lab_key,activityTitle:act.title,practiceTitle:task.title,task:t,errors:0,feedback:'',fbOk:false,result:null,busy:false}
   snapRef.current=null;lastEv.current=0
   setSession(s);setPage('Laboratorios');setActiveLab(LAB_LABEL[act.lab_key]);logEvent('sesion_inicio',{attempt_number:at.attempt_number},s)
  }catch(e){notify(e.message)}
 }
 const runCheck=()=>GRADED[session.labKey].check(session.task,snapRef.current||{})
 const verify=()=>{const r=runCheck();logEvent(r.ok?'ejecucion':'error',{op:'comprobar',ok:r.ok,message:r.message});setSession(s=>({...s,feedback:r.message,fbOk:r.ok,errors:s.errors+(r.ok?0:1)}))}
 const submitSession=async()=>{
  const r=runCheck(),errors=session.errors+(r.ok?0:1)
  setSession(s=>({...s,busy:true}))
  try{
   const res=await api.post(`/attempts/${session.attemptId}/submit`,{score:Math.round(r.ratio*session.maxScore*100)/100,errors,result:{task:session.task.text,answer:snapRef.current,verified:r.ok,message:r.message,checker:'client-v1'}})
   await loadStudent(user)
   setSession(s=>({...s,result:res,busy:false}))
  }catch(e){notify(e.message);setSession(s=>({...s,busy:false}))}
 }
 const leaveSession=()=>{logEvent('sesion_fin',{submitted:!!session?.result});setSession(null);setActiveLab('');setPage('Prácticas asignadas')}
 const labSession=session?{
  onState:(snap)=>{const first=snapRef.current===null;snapRef.current=snap;const now=Date.now();if(!first&&now-lastEv.current>5000){lastEv.current=now;logEvent('operacion',{op:'edicion',...snap})}},
  onEvent:(type,payload)=>logEvent(type,payload),
 }:null
 const practiceBar=session&&<div className="panel practice-bar">
  <div className="pb-head"><div><small>PRÁCTICA EN CURSO · INTENTO {session.attemptNumber} DE {session.maxAttempts}</small><h3>{session.practiceTitle} — {session.activityTitle}</h3></div><span className="count-pill">{session.maxScore} pts</span></div>
  <p><b>Reto:</b> {session.task.text}</p>
  {session.feedback&&!session.result&&<div className={'logic-message '+(session.fbOk?'success-message':'error-message')}>{session.feedback}</div>}
  {session.result?<><div className={'logic-message '+(session.result.success?'success-message':'error-message')}>Resultado enviado: {session.result.score} / {session.result.max_score} puntos · {session.result.success?'aprobado':'no aprobado'} · {session.result.errors} errores.</div><div className="pb-actions"><button className="primary-btn" onClick={leaveSession}>Volver a mis prácticas</button></div></>
  :<div className="pb-actions"><button className="outline-btn" onClick={verify}>Comprobar</button><button className="primary-btn" disabled={session.busy} onClick={submitSession}>Enviar resultado</button><button className="outline-btn" onClick={leaveSession}>Salir sin enviar</button></div>}
 </div>
 const initials=(user?.full_name||'').split(' ').map(x=>x[0]).slice(0,2).join('').toUpperCase()
 const scored=students.filter(s=>s.attempts>0)
 const avgAll=scored.length?scored.reduce((a,s)=>a+s.score,0)/scored.length:null
 const lowCount=scored.filter(s=>s.score<7).length,pendCount=students.filter(s=>s.attendance<100).length
 const metricCards=[
  {label:'Estudiantes inscritos',value:students.length,sub:`En ${groups.length} grupos activos`,icon:Users,tone:'blue'},
  {label:'Promedio general',value:avgAll===null?'—':avgAll.toFixed(1),sub:'Calculado con intentos enviados',icon:Target,tone:'green'},
  {label:'Prácticas activas',value:practiceList.length,sub:'Asignadas a tus grupos',icon:ClipboardList,tone:'purple'},
  {label:'Alumnos en riesgo',value:scored.filter(s=>s.score<6).length,sub:'Promedio menor a 6',icon:CircleAlert,tone:'red'},
 ]
 const dist=[['Excelente (9–10)',scored.filter(s=>s.score>=9).length,'#16b981'],['Bueno (8–8.9)',scored.filter(s=>s.score>=8&&s.score<9).length,'#3195ef'],['Regular (7–7.9)',scored.filter(s=>s.score>=7&&s.score<8).length,'#8b75e8'],['En riesgo (0–6.9)',lowCount,'#fb6680']]
 const fScored=filtered.filter(s=>s.attempts>0)
 const fAvg=fScored.length?(fScored.reduce((a,s)=>a+s.score,0)/fScored.length).toFixed(1)+' / 10':'—'
 const fProg=filtered.length?Math.round(filtered.reduce((a,s)=>a+s.attendance,0)/filtered.length):0
 const totAtt=students.reduce((a,s)=>a+s.attempts,0),avgAtt=students.length?(totAtt/students.length).toFixed(1):'—'
 const rates=students.filter(s=>s.success!=null),passRate=rates.length?Math.round(rates.reduce((a,s)=>a+s.success,0)/rates.length)+'%':'—'
 const progAvg=students.length?Math.round(students.reduce((a,s)=>a+s.attendance,0)/students.length):0
 const sPend=myTasks.filter(t=>t.status==='Pendiente').length,sDone=myTasks.length-sPend,sAtt=myMetrics?.stats.attempts_total||0,sProg=Math.round(myMetrics?.progress_pct||0)
 const sAvg=myMetrics?.stats.avg_score_pct!=null?(myMetrics.stats.avg_score_pct/10).toFixed(1):'—'
 if(!authenticated) return booting?null:<LoginScreen onLogin={enter}/>
 const logout=doLogout
 return <div className="app-shell">
  <aside className="sidebar">
   <div className="brand"><div className="brand-mark">L</div><div><b>LIMD</b><small>LABORATORIO INTERACTIVO</small></div></div>
   <div className="side-caption">MENÚ PRINCIPAL</div>
   {currentNav.map(n=><button key={n.label} className={'nav-item '+(page===n.label?'active':'')} onClick={()=>setPage(n.label)}><n.icon size={17}/><span>{n.label}</span></button>)}
   <div className="side-bottom"><div className="profile"><div className="avatar">{initials}</div><div><b>{user?.full_name}</b><small>{role}</small></div><ChevronDown size={15}/></div><button className="logout" onClick={logout}><LogOut size={16}/> Cerrar sesión</button></div>
  </aside>
  <main className="main">
   <header className="topbar"><button className="mobile-menu"><Menu/></button><div><span className="eyebrow">PANEL DEL {role.toUpperCase()}</span><h1>{page}</h1></div><div className="top-actions"><span className="period">Sesión activa</span><button className="icon-btn"><Bell size={18}/><i/></button><div className="top-user"><div className="avatar small">{initials}</div><div><b>{user?.full_name}</b><small>{role}</small></div></div></div></header>
   <div className="content">
    {role==='Administrador'&&page==='Resumen'&&<><div className="welcome-row"><div><h2>Panel general de administración</h2><p>Control de usuarios y organización académica de LIMD.</p></div><span className="count-pill">Ciclo escolar 2026</span></div><div className="metric-grid"><div className="metric-card"><div className="metric-icon blue"><Users size={19}/></div><span>Cuentas registradas</span><strong>{accounts.length}</strong><small>Usuarios en el sistema</small></div><div className="metric-card"><div className="metric-icon green"><GraduationCap size={19}/></div><span>Docentes</span><strong>{accounts.filter(a=>a.role==='Docente').length}</strong><small>Personal académico</small></div><div className="metric-card"><div className="metric-icon purple"><BookOpen size={19}/></div><span>Asignaturas</span><strong>{catalog.subjects.length}</strong><small>Registradas en el sistema</small></div><div className="metric-card"><div className="metric-icon red"><Users size={19}/></div><span>Estudiantes</span><strong>{accounts.filter(a=>a.role==='Estudiante').length}</strong><small>Cuentas con rol estudiante</small></div></div><div className="two-col"><section className="panel"><div className="panel-head"><div><h3>Accesos rápidos</h3><p>Administración de la plataforma</p></div></div><div className="admin-shortcuts"><button onClick={()=>setPage('Gestión de cuentas')}><Users/>Gestionar cuentas</button><button onClick={()=>setPage('Docentes y estudiantes')}><GraduationCap/>Directorio académico</button><button onClick={()=>setPage('Asignaturas, periodos y grupos')}><BookOpen/>Organización académica</button><button onClick={()=>setPage('Configuración general')}><Settings/>Configuración</button></div></section><section className="panel"><div className="panel-head"><div><h3>Estado del sistema</h3><p>Preparación para futuras integraciones</p></div><span className="status done-status">Conectado a la API</span></div><div className="alert warning"><CircleAlert/><div><b>Persistencia activa</b><small>Los datos se guardan en PostgreSQL mediante la API.</small></div></div><div className="alert warning"><KeyRound/><div><b>Autenticación con JWT</b><small>El servidor valida el rol en cada operación.</small></div></div></section></div></>}
    {role==='Administrador'&&page==='Gestión de cuentas'&&<><div className="welcome-row"><div><h2>Gestión de cuentas</h2><p>Consulta, registra y administra los accesos de usuarios.</p></div><button className="primary-btn" onClick={()=>setAccountModal(true)}><Plus size={16}/> Nueva cuenta</button></div><section className="panel"><div className="toolbar"><div className="search"><Search size={17}/><input placeholder="Buscar por nombre o correo..." value={query} onChange={e=>setQuery(e.target.value)}/></div></div><div className="table-wrap"><table><thead><tr><th>NOMBRE</th><th>CORREO</th><th>ROL</th><th>ESTADO</th><th>ACCIÓN</th></tr></thead><tbody>{accounts.filter(a=>(a.name+a.email+a.role).toLowerCase().includes(query.toLowerCase())).map(a=><tr key={a.id}><td><b>{a.name}</b></td><td>{a.email}</td><td>{a.role}</td><td><span className={'status '+(a.status==='Activo'?'done-status':'pending-status')}>{a.status}</span></td><td><button className="row-action" onClick={()=>removeAccount(a)} title="Dar de baja"><Trash2 size={16}/></button></td></tr>)}</tbody></table></div></section></>}
    {role==='Administrador'&&page==='Docentes y estudiantes'&&<><div className="welcome-row"><div><h2>Directorio académico</h2><p>Consulta los usuarios organizados por rol.</p></div></div><div className="metric-grid"><div className="metric-card"><span>Docentes</span><strong>{accounts.filter(a=>a.role==='Docente').length}</strong><small>Cuentas activas</small></div><div className="metric-card"><span>Estudiantes</span><strong>{accounts.filter(a=>a.role==='Estudiante').length}</strong><small>Cuentas con rol estudiante</small></div><div className="metric-card"><span>Administradores</span><strong>{accounts.filter(a=>a.role==='Administrador').length}</strong><small>Gestión de plataforma</small></div><div className="metric-card"><span>Grupos</span><strong>{catalog.groups.length}</strong><small>Grupos activos</small></div></div><section className="panel"><div className="panel-head"><div><h3>Personal y alumnado</h3><p>Listado de cuentas registradas</p></div></div><div className="table-wrap"><table><thead><tr><th>NOMBRE</th><th>CORREO</th><th>ROL</th><th>ESTADO</th></tr></thead><tbody>{accounts.map(a=><tr key={a.id}><td><b>{a.name}</b></td><td>{a.email}</td><td>{a.role}</td><td><span className={'status '+(a.status==='Activo'?'done-status':'pending-status')}>{a.status}</span></td></tr>)}</tbody></table></div></section></>}
    {role==='Administrador'&&page==='Asignaturas, periodos y grupos'&&<><div className="welcome-row"><div><h2>Organización académica</h2><p>Administra asignaturas, periodos escolares y grupos.</p></div></div><section className="panel"><div className="admin-tabs">{['Asignaturas','Periodos','Grupos'].map(t=><button className={adminTab===t?'selected':''} onClick={()=>setAdminTab(t)}>{t}</button>)}</div>{adminTab==='Asignaturas'&&<div className="admin-list">{catalog.subjects.map((x)=><div key={x.id}><BookMarked/><span><b>{x.name}</b><small>{x.code}</small></span><span className="status done-status">Activa</span></div>)}</div>}{adminTab==='Periodos'&&<div className="admin-list">{catalog.periods.map(x=><div key={x.id}><CalendarRange/><span><b>{x.name}</b><small>{x.start_date} a {x.end_date}</small></span><span className="status active-status">Registrado</span></div>)}</div>}{adminTab==='Grupos'&&<div className="admin-list">{catalog.groups.map(x=><div key={x.id}><Users/><span><b>{x.name}</b><small>Cuatrimestre {x.cuatrimestre}</small></span><span className="status done-status">Activo</span></div>)}</div>}<p className="helper-note">Datos reales del servidor. Por ahora el alta de asignaturas, periodos y grupos se hace desde la documentación de la API (/docs).</p></section></>}
    {role==='Administrador'&&page==='Configuración general'&&<><div className="welcome-row"><div><h2>Configuración general</h2><p>Preferencias generales de la plataforma LIMD.</p></div></div><section className="panel settings"><h2>Preferencias del sistema</h2>{[['registration','Permitir solicitudes de registro'],['notifications','Enviar notificaciones del sistema'],['maintenance','Activar modo mantenimiento']].map(([k,label])=><label><span>{label}</span><input type="checkbox" checked={adminSettings[k]} onChange={e=>setAdminSettings({...adminSettings,[k]:e.target.checked})}/></label>)}<p className="helper-note">Estas preferencias solo se mantienen mientras la aplicación está abierta.</p></section></>}
    {page==='Resumen y métricas'&&<><div className="welcome-row"><div><h2>Resumen de tu actividad</h2><p>Consulta el desempeño y avance de tus grupos.</p></div><select value={group} onChange={e=>setGroup(e.target.value)}>{groups.map(g=><option key={g.id}>{g.label}</option>)}<option>Todos los grupos</option></select></div>
     <div className="metric-grid">{metricCards.map(m=><div className="metric-card" key={m.label}><div className={'metric-icon '+m.tone}><m.icon size={19}/></div><span>{m.label}</span><strong>{m.value}</strong><small>{m.sub}</small></div>)}</div>
     <div className="two-col"><section className="panel"><div className="panel-head"><div><h3>Distribución de calificaciones</h3><p>Desempeño de estudiantes por rango</p></div><button className="text-btn">Ver detalle</button></div>{dist.map(([t,v,c])=><div className="bar-row" key={t}><div><span>{t}</span><b>{v} alumnos</b></div><div className="bar"><i style={{width:(v/Math.max(students.length,1)*100)+'%',background:c}}/></div></div>)}</section>
     <section className="panel"><div className="panel-head"><div><h3>Alertas y atención específica</h3><p>Alumnos que requieren seguimiento</p></div><span className="count-pill">{[lowCount,pendCount].filter(Boolean).length} alertas</span></div><div className="alert danger"><CircleAlert size={17}/><div><b>Rendimiento bajo</b><small>{lowCount} alumnos con promedio menor a 7</small></div></div><div className="alert warning"><Clock3 size={17}/><div><b>Prácticas pendientes</b><small>{pendCount} alumnos con actividades sin completar</small></div></div><div className="attention-list"><b>Estudiantes prioritarios</b>{students.filter(s=>s.score<7.5).slice(0,3).map(s=><div><span>{s.name}</span><b>{s.score.toFixed(1)}</b></div>)}</div></section></div>
     <section className="panel"><div className="panel-head"><div><h3>Progreso de prácticas y actividades</h3><p>Seguimiento de entregas de tus grupos</p></div><button className="primary-btn" onClick={()=>setModal(true)}><Plus size={16}/> Crear práctica</button></div><PracticeTable items={practiceList}/></section>
    </>}
    {page==='Grupos y estudiantes'&&<><div className="welcome-row"><div><h2>Directorio de estudiantes</h2><p>Consulta los integrantes, asistencia y desempeño de cada grupo.</p></div><button className="primary-btn" onClick={()=>notify('El alta de estudiantes y su asignación a grupos la realiza el administrador')}><Plus size={16}/> Agregar estudiante</button></div><div className="panel"><div className="toolbar"><div className="search"><Search size={17}/><input placeholder="Buscar por nombre o correo..." value={query} onChange={e=>setQuery(e.target.value)}/></div><select value={group} onChange={e=>setGroup(e.target.value)}>{groups.map(g=><option key={g.id}>{g.label}</option>)}<option>Todos los grupos</option></select><button className="outline-btn"><Filter size={15}/> Filtros</button></div><div className="group-summary"><div><span>Grupo seleccionado</span><b>{group}</b></div><div><span>Estudiantes</span><b>{filtered.length}</b></div><div><span>Promedio del grupo</span><b>{fAvg}</b></div><div><span>Progreso promedio</span><b>{fProg}%</b></div></div><StudentTable items={filtered} onDelete={deleteStudent}/></div></>}
    {page==='Prácticas y tareas'&&<><div className="welcome-row"><div><h2>Catálogo de prácticas y actividades</h2><p>Crea actividades y asígnalas a tus grupos.</p></div><button className="primary-btn" onClick={()=>setModal(true)}><Plus size={16}/> Crear nueva práctica</button></div><div className="practice-grid">{practiceList.map(p=><div className="practice-card"><div className="practice-top"><span className="tag">{p.topic}</span><span className="state">{p.state}</span></div><h3>{p.title}</h3><p><Users size={14}/> {p.group}</p><p><CalendarDays size={14}/> Fecha límite: {p.due}</p><div className="progress-label"><span>Entregas recibidas</span><b>{p.done}/{p.assigned}</b></div><div className="bar"><i style={{width:(p.assigned?p.done/p.assigned*100:0)+'%'}}/></div><button className="text-btn" onClick={()=>setPage('Resultados e intentos')}>Ver resultados →</button></div>)}</div></>}
    {page==='Resultados e intentos'&&<><div className="welcome-row"><div><h2>Registro de evaluaciones e intentos</h2><p>Consulta calificaciones, intentos realizados y avance por estudiante.</p></div><button className="outline-btn" onClick={()=>notify('Reporte de demostración preparado')}><Download size={16}/> Exportar reporte</button></div><div className="panel"><div className="toolbar"><select><option>Todas las prácticas</option>{practiceList.map(p=><option>{p.title}</option>)}</select><select><option>Todos los grupos</option>{groups.map(g=><option key={g.id}>{g.label}</option>)}</select><div className="search"><Search size={17}/><input placeholder="Buscar estudiante..." value={query} onChange={e=>setQuery(e.target.value)}/></div></div><StudentTable items={filtered} onDelete={()=>{}} results/></div><div className="metric-grid lower"><div className="metric-card"><span>Intentos registrados</span><strong>{totAtt}</strong><small>En el periodo actual</small></div><div className="metric-card"><span>Promedio de intentos</span><strong>{avgAtt}</strong><small>Por práctica asignada</small></div><div className="metric-card"><span>Tasa de aprobación</span><strong>{passRate}</strong><small>De las entregas evaluadas</small></div><div className="metric-card"><span>Progreso global</span><strong>{progAvg}%</strong><small>Actividades completadas</small></div></div></>}
    {role==='Docente'&&page==='Configuración'&&<section className="panel settings"><h2>Configuración del panel</h2><p>Preferencias de notificaciones y seguimiento académico.</p>{['Recibir alertas de prácticas pendientes','Notificar cuando un estudiante esté en riesgo','Mostrar métricas de todos mis grupos'].map(t=><label><span>{t}</span><input type="checkbox" defaultChecked/></label>)}</section>}
    {role==='Estudiante'&&page==='Mi resumen'&&<><div className="welcome-row"><div><h2>¡Hola, {user?.full_name.split(' ')[0]}! Este es tu espacio de aprendizaje.</h2><p>Consulta tus actividades, entra a los laboratorios y revisa cuánto has avanzado.</p></div><span className="count-pill">{groups.map(g=>g.label).join(", ")||"Sin grupo"}</span></div><div className="metric-grid"><div className="metric-card"><div className="metric-icon blue"><ClipboardList size={19}/></div><span>Prácticas pendientes</span><strong>{sPend}</strong><small>Actividades por completar</small></div><div className="metric-card"><div className="metric-icon green"><CheckCircle2 size={19}/></div><span>Prácticas completadas</span><strong>{sDone}</strong><small>De {myTasks.length} asignadas</small></div><div className="metric-card"><div className="metric-icon purple"><Target size={19}/></div><span>Promedio actual</span><strong>{sAvg}</strong><small>Sobre 10 puntos</small></div><div className="metric-card"><div className="metric-icon red"><TrendingUp size={19}/></div><span>Avance del periodo</span><strong>{sProg}%</strong><small>Actividades enviadas del total</small></div></div><div className="two-col"><section className="panel"><div className="panel-head"><div><h3>Próximas entregas</h3><p>Organiza tus actividades pendientes</p></div><button className="text-btn" onClick={()=>setPage('Prácticas asignadas')}>Ver todas</button></div>{myTasks.filter(t=>t.status==='Pendiente').map(t=><div className="student-task-row"><div className="task-icon"><ClipboardList size={17}/></div><div className="task-info"><b>{t.title}</b><small>Fecha límite: {t.due}</small></div><span className="status pending-status">Pendiente</span></div>)}</section><section className="panel"><div className="panel-head"><div><h3>Mi progreso</h3><p>Actividades completadas del periodo</p></div></div><div className="big-progress"><strong>{sProg}%</strong><div className="bar"><i style={{width:sProg+'%'}}/></div><small>Has completado {sDone} de {myTasks.length} prácticas asignadas.</small></div><div className="alert warning"><Clock3 size={17}/><div><b>Recuerda tus entregas</b><small>Tienes {sPend} prácticas pendientes.</small></div></div></section></div><section className="panel"><div className="panel-head"><div><h3>Actividad reciente</h3><p>Tus últimas entregas y resultados</p></div><button className="text-btn" onClick={()=>setPage('Actividades y resultados')}>Consultar resultados</button></div><StudentActivityTable tasks={myTasks}/></section></>}
    {role==='Estudiante'&&page==='Prácticas asignadas'&&<><div className="welcome-row"><div><h2>Mis prácticas</h2><p>Revisa las indicaciones y el estado de cada práctica asignada por tu docente.</p></div></div><div className="practice-grid">{myTasks.map(t=><div className="practice-card"><div className="practice-top"><span className="tag">{t.topic}</span><span className={'status '+(t.status==='Completada'?'done-status':'pending-status')}>{t.status}</span></div><h3>{t.title}</h3><p><CalendarDays size={14}/> Fecha límite: {t.due}</p><p><Target size={14}/> Intentos permitidos: {t.attempts}</p><div className="progress-label"><span>{t.status==='Completada'?'Calificación':'Estado de entrega'}</span><b>{t.status==='Completada'?t.score+'/10':'Por realizar'}</b></div><button className="primary-btn" onClick={()=>{if(t.status==='Completada'){notify('Esta práctica ya fue entregada.')}else{const act=t.activities.find(x=>!x.ok&&(x.open||x.used<t.attempts));if(!act){notify('No tienes intentos disponibles en esta práctica')}else{startPractice(t,act)}}}}>{t.status==='Completada'?'Ver retroalimentación':'Comenzar práctica'} <Eye size={14}/></button></div>)}</div></>}
    {role==='Estudiante'&&page==='Laboratorios'&&<>{session&&practiceBar}{activeLab==='Lógica proposicional'?<LogicLab session={labSession} onBack={()=>session?leaveSession():setActiveLab('')}/>:activeLab==='Teoría de conjuntos'?<SetLab session={labSession} onBack={()=>session?leaveSession():setActiveLab('')}/>:activeLab==='Relaciones'?<RelationsLab onBack={()=>setActiveLab('')}/>:activeLab==='Funciones'?<FunctionsLab onBack={()=>setActiveLab('')}/>:activeLab==='Grafos'?<GraphLab onBack={()=>setActiveLab('')}/>:activeLab==='Árboles'?<TreeLab onBack={()=>setActiveLab('')}/>:activeLab==='Conteo'?<CountLab onBack={()=>setActiveLab('')}/>:activeLab==='Recurrencias'?<RecurrenceLab onBack={()=>setActiveLab('')}/>:activeLab==='Álgebra booleana'?<BooleanLab onBack={()=>setActiveLab('')}/>:<><div className="welcome-row"><div><h2>Laboratorios interactivos</h2><p>Practica los temas de Matemáticas Discretas mediante ejercicios interactivos.</p></div></div><div className="practice-grid">{[{title:'Lógica proposicional',desc:'Construye expresiones, consulta tablas de verdad y verifica equivalencias.',icon:BookOpen},{title:'Teoría de conjuntos',desc:'Realiza uniones, intersecciones, diferencias y productos cartesianos.',icon:Target},{title:'Relaciones',desc:'Analiza propiedades, equivalencias y relaciones de orden.',icon:ChartNoAxesCombined},{title:'Funciones',desc:'Trabaja con dominio, codominio, imagen y composición.',icon:TrendingUp},{title:'Grafos',desc:'Representa grafos dirigidos, no dirigidos, recorridos y caminos.',icon:Users},{title:'Árboles',desc:'Practica árboles binarios, recorridos, búsquedas y balanceo.',icon:GitBranch},{title:'Conteo',desc:'Resuelve ejercicios de permutaciones y combinaciones.',icon:Calculator},{title:'Recurrencias',desc:'Representa y analiza relaciones de recurrencia.',icon:Repeat2},{title:'Álgebra booleana',desc:'Simplifica expresiones y construye tablas y circuitos lógicos.',icon:Binary}].map(l=><div className="practice-card lab-card" key={l.title}><div className="lab-symbol"><l.icon size={22}/></div><h3>{l.title}</h3><p>{l.desc}</p><button className="primary-btn" onClick={()=>setActiveLab(l.title)}>Entrar al laboratorio <Eye size={14}/></button></div>)}</div></>}</>}
    {role==='Estudiante'&&page==='Actividades y resultados'&&<><div className="welcome-row"><div><h2>Mis actividades y resultados</h2><p>Consulta tus entregas, calificaciones e intentos realizados.</p></div><button className="outline-btn" onClick={()=>notify('Reporte de demostración preparado')}><Download size={16}/> Descargar reporte</button></div><section className="panel"><StudentActivityTable tasks={myTasks}/></section><div className="metric-grid lower"><div className="metric-card"><span>Actividades entregadas</span><strong>{sDone}</strong><small>En el periodo actual</small></div><div className="metric-card"><span>Intentos realizados</span><strong>{sAtt}</strong><small>En todas las prácticas</small></div><div className="metric-card"><span>Promedio de calificación</span><strong>{sAvg}</strong><small>Sobre 10 puntos</small></div><div className="metric-card"><span>Actividades pendientes</span><strong>{sPend}</strong><small>Por completar</small></div></div></>}
    {role==='Estudiante'&&page==='Mi avance'&&<><div className="welcome-row"><div><h2>Mi avance académico</h2><p>Visualiza tu progreso individual durante el periodo.</p></div></div><div className="metric-grid"><div className="metric-card"><span>Avance total</span><strong>75%</strong><small>6 de 8 actividades</small></div><div className="metric-card"><span>Promedio</span><strong>8.7</strong><small>Desempeño actual</small></div><div className="metric-card"><span>Mejor resultado</span><strong>10.0</strong><small>Práctica de conjuntos</small></div><div className="metric-card"><span>Intentos disponibles</span><strong>4</strong><small>En prácticas pendientes</small></div></div><section className="panel"><div className="panel-head"><div><h3>Progreso por tema</h3><p>Porcentaje de actividades completadas</p></div></div>{[['Lógica proposicional',100],['Teoría de conjuntos',80],['Relaciones y funciones',60],['Grafos y árboles',40]].map(([topic,value])=><div className="bar-row"><div><span>{topic}</span><b>{value}%</b></div><div className="bar"><i style={{width:value+'%'}}/></div></div>)}</section></>}
   </div>
  </main>
  {accountModal&&<div className="overlay"><div className="modal"><div className="modal-head"><div><h2>Crear cuenta</h2><p>Registra un usuario y asigna su rol.</p></div><button className="icon-btn" onClick={()=>setAccountModal(false)}><X/></button></div><label>Nombre completo<input value={newAccount.name} onChange={e=>setNewAccount({...newAccount,name:e.target.value})} placeholder="Nombre del usuario"/></label><label>Correo institucional<input type="email" value={newAccount.email} onChange={e=>setNewAccount({...newAccount,email:e.target.value})} placeholder="usuario@limd.edu.mx"/></label><label>Contraseña inicial<input type="password" value={newAccount.password} onChange={e=>setNewAccount({...newAccount,password:e.target.value})} placeholder="Mínimo 8 caracteres" autoComplete="new-password"/></label><label>Rol<select value={newAccount.role} onChange={e=>setNewAccount({...newAccount,role:e.target.value})}><option>Docente</option><option>Estudiante</option><option>Administrador</option></select></label><div className="modal-actions"><button className="outline-btn" onClick={()=>setAccountModal(false)}>Cancelar</button><button className="primary-btn" onClick={()=>{if(!newAccount.name.trim()||!/^\S+@\S+\.\S+$/.test(newAccount.email)||newAccount.password.length<8){setToast('Completa nombre, correo válido y contraseña (mínimo 8 caracteres)');return}saveAccount()}}>Guardar cuenta</button></div></div></div>}
  {modal&&<div className="overlay"><div className="modal"><div className="modal-head"><div><h2>Crear y asignar nueva práctica</h2><p>Completa los datos para publicar la actividad.</p></div><button className="icon-btn" onClick={()=>setModal(false)}><X/></button></div><label>Título de la práctica<input value={practice.title} onChange={e=>setPractice({...practice,title:e.target.value})} placeholder="Ej. Práctica 1. Lógica proposicional"/></label><div className="form-row"><label>Área o laboratorio<select value={practice.topic} onChange={e=>setPractice({...practice,topic:e.target.value})}>{GRADED_LABELS.map(l=><option key={l}>{l}</option>)}</select></label><label>Grupo asignado<select value={practice.group} onChange={e=>setPractice({...practice,group:e.target.value})}>{groups.map(g=><option key={g.id}>{g.label}</option>)}</select></label></div><div className="form-row"><label>Fecha límite<input type="date" value={practice.due} onChange={e=>setPractice({...practice,due:e.target.value})}/></label><label>Intentos permitidos<select value={practice.attempts} onChange={e=>setPractice({...practice,attempts:e.target.value})}>{[1,2,3,5].map(n=><option key={n} value={n}>{n} {n===1?'intento':'intentos'}</option>)}</select></label></div><label>Instrucciones<textarea value={practice.description} onChange={e=>setPractice({...practice,description:e.target.value})} placeholder="Escribe las indicaciones para tus estudiantes..."/></label><div className="modal-actions"><button className="outline-btn" onClick={()=>setModal(false)}>Cancelar</button><button className="primary-btn" onClick={savePractice}>Publicar práctica</button></div></div></div>}
  {toast&&<div className="toast"><CheckCircle2 size={17}/>{toast}</div>}
 </div>
}
function LoginScreen({onLogin}){
 const [identifier,setIdentifier]=useState(''),[password,setPassword]=useState(''),[error,setError]=useState(''),[show,setShow]=useState(false),[busy,setBusy]=useState(false)
 const submit=async(e)=>{e.preventDefault();setError('');if(!identifier.trim()||!password){setError('Completa el correo y la contraseña.');return}setBusy(true);try{const u=await api.login(identifier.trim().toLowerCase(),password);onLogin(u)}catch(err){setError(err.status===401?'Correo o contraseña incorrectos, o cuenta inactiva.':err.message)}finally{setBusy(false)}}
 return <div className="login-screen"><div className="login-card"><div className="login-brand"><div className="brand-mark">L</div><div><b>LIMD</b><small>LABORATORIO INTERACTIVO DE MATEMÁTICAS DISCRETAS</small></div></div><div className="login-icon"><ShieldCheck size={25}/></div><h1>Bienvenido a LIMD</h1><p className="login-subtitle">Inicia sesión para acceder a tu espacio de trabajo.</p><form onSubmit={submit}><label>Correo<div className="login-input"><Mail size={17}/><input value={identifier} onChange={e=>setIdentifier(e.target.value)} placeholder="usuario@limd.edu.mx" autoComplete="username"/></div></label><label>Contraseña<div className="login-input"><Lock size={17}/><input type={show?'text':'password'} value={password} onChange={e=>setPassword(e.target.value)} placeholder="Ingresa tu contraseña" autoComplete="current-password"/><button type="button" onClick={()=>setShow(!show)}>{show?'Ocultar':'Ver'}</button></div></label>{error&&<div className="login-error"><CircleAlert size={16}/>{error}</div>}<button className="primary-btn login-submit" type="submit" disabled={busy}>Iniciar sesión <KeyRound size={16}/></button></form><p className="login-foot">Acceso académico · Plataforma LIMD</p></div></div>
}
function PracticeTable({items}){return <div className="table-wrap"><table><thead><tr><th>PRÁCTICA</th><th>GRUPO</th><th>ENTREGAS</th><th>FECHA LÍMITE</th><th>ESTADO</th></tr></thead><tbody>{items.map(p=><tr key={p.id}><td><b>{p.title}</b><small>{p.topic}</small></td><td>{p.group}</td><td><b>{p.done}/{p.assigned}</b><div className="mini-progress"><i style={{width:(p.assigned?p.done/p.assigned*100:0)+'%'}}/></div></td><td>{p.due}</td><td><span className="status active-status">{p.state}</span></td></tr>)}</tbody></table></div>}
function StudentTable({items,onDelete,results=false}){return <div className="table-wrap"><table><thead><tr><th>ESTUDIANTE</th><th>PROGRESO</th><th>{results?'CALIFICACIÓN':'PROMEDIO'}</th>{results&&<th>INTENTOS</th>}<th>ESTADO</th><th>ACCIONES</th></tr></thead><tbody>{items.map(s=><tr key={s.id}><td><div className="student-cell"><div className="avatar student-avatar">{s.name.split(' ').map(x=>x[0]).slice(0,2).join('')}</div><div><b>{s.name}</b><small>{s.email}</small></div></div></td><td>{s.attendance}%</td><td><b className={s.score<7?'low-score':''}>{s.score.toFixed(1)}/10</b></td>{results&&<td> {s.attempts} </td>}<td><span className={'status '+(s.status==='Entregado'?'done-status':s.status==='Pendiente'?'pending-status':'review-status')}>{s.status}</span></td><td><button className="row-action" title="Ver detalle"><Eye size={16}/></button><button className="row-action" title="Eliminar de la vista" onClick={()=>onDelete(s.id)}><Trash2 size={16}/></button></td></tr>)}</tbody></table>{items.length===0&&<div className="empty">No se encontraron estudiantes.</div>}</div>}
export default App
