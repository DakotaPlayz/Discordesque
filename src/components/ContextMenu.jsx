import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {Check,ChevronRight} from 'lucide-react';

// Keyboard and pointer accessible context menu with a look original to Mirlume.
// Items: {label,icon,checked,danger,disabled,onClick,submenu,divider,description}.
export default function ContextMenu({menu,onClose,items=[]}) {
  const [sub,setSub]=useState(-1);
  const [mobile,setMobile]=useState(()=>window.matchMedia('(max-width:700px)').matches);
  const [position,setPosition]=useState(null);
  useEffect(()=>{const mq=window.matchMedia('(max-width:700px)');const change=()=>setMobile(mq.matches);mq.addEventListener('change',change);return()=>mq.removeEventListener('change',change);},[]);
  const ref=useRef(null);
  useEffect(()=>{
    if(!menu)return;
    const closeKey=e=>{if(e.key==='Escape')onClose();};
    const closeOutside=e=>{if(ref.current&&!ref.current.contains(e.target))onClose();};
    // Mobile sheets are anchored to the viewport: background scroll/layout changes
    // (including the drawer settling) must not dismiss a newly opened sheet.
    const closeScroll=e=>{if(!mobile&&ref.current&&!ref.current.contains(e.target))onClose();};
    window.addEventListener('keydown',closeKey);
    window.addEventListener('pointerdown',closeOutside);
    window.addEventListener('scroll',closeScroll,true);
    return()=>{
      window.removeEventListener('keydown',closeKey);
      window.removeEventListener('pointerdown',closeOutside);
      window.removeEventListener('scroll',closeScroll,true);
    };
  },[menu,onClose,mobile]);
  useEffect(()=>{if(!menu||mobile)return;const place=()=>{const el=ref.current;if(!el)return;const rect=el.getBoundingClientRect();setPosition({left:Math.max(8,Math.min(menu.x||0,window.innerWidth-rect.width-8)),top:Math.max(8,Math.min(menu.y||0,window.innerHeight-rect.height-8))});};place();window.addEventListener('resize',place);return()=>window.removeEventListener('resize',place);},[menu,mobile,sub]);
  if(!menu)return null;
  const x=Math.max(8,Math.min(menu.x||0,window.innerWidth-300));
  const y=Math.max(8,Math.min(menu.y||0,window.innerHeight-410));
  const select=(item)=>{
    if(item.disabled)return;
    if(item.submenu){return;}
    onClose();item.onClick?.();
  };
  const renderList=(entries,child=false)=>entries.map((item,i)=>{
    if(item.divider)return <div key={'separator-'+i} className="mctx-divider" role="separator"/>;
    const Icon=item.icon;
    return <div className="mctx-wrapper" key={(item.label||'item')+'-'+i}>
      <button type="button" role={item.checked!==undefined?'menuitemcheckbox':'menuitem'}
        aria-checked={item.checked!==undefined?Boolean(item.checked):undefined}
        className={'mctx-item'+(item.danger?' danger':'')+(item.disabled?' unavailable':'')+(sub===i&&!child?' submenu-active':'')}
        disabled={item.disabled} title={item.disabled?item.description:undefined}
        onMouseEnter={()=>{if(!child&&!mobile)setSub(i);}}
        onClick={()=>item.submenu?(setSub(s=>s===i?-1:i)):select(item)}>
        {Icon&&<Icon size={17} strokeWidth={1.9} aria-hidden="true"/>}
        <span className="mctx-label"><span>{item.label}</span>{item.description&&!item.disabled&&<small>{item.description}</small>}</span>
        {item.checked!==undefined&&<span className={'mctx-check'+(item.checked?' checked':'')} aria-hidden="true">{item.checked?<Check size={12}/>:null}</span>}
        {item.submenu&&<ChevronRight size={16} aria-hidden="true"/>}
      </button>
      {!child&&item.submenu&&sub===i&&<div className="mctx-submenu" role="menu" aria-label={item.label}>{renderList(item.submenu,true)}</div>}
    </div>;
  });
  return createPortal(<>{mobile&&<div className="mctx-mobile-backdrop" aria-hidden="true" onClick={onClose}/>}<div className={'mctx-panel'+(mobile?' mctx-mobile-sheet':' mctx-desktop-clamped')} style={mobile?undefined:(position||{left:x,top:y})} role="menu" aria-label={menu.title||'Actions'} ref={ref}>
    {mobile&&<div className="mctx-sheet-heading"><span>{menu.title||'Actions'}</span><button type="button" aria-label="Close menu" onClick={onClose}>×</button></div>}{!mobile&&menu.title&&<div className="mctx-title">{menu.title}</div>}
    {renderList(items)}
  </div></>,document.body);
}

// A long press may open a portal directly underneath the held finger. Chromium
// can retarget the resulting compatibility click to that newly mounted sheet
// or its backdrop. Consume that gesture's click at document capture, not just
// on the original trigger. A NEW pointerdown always disarms the guard, so the
// next deliberate tap (including a menu action or outside dismissal) works.
function guardLongPressRelease(pointerId){
  let timeout;
  const cleanup=()=>{
    clearTimeout(timeout);
    document.removeEventListener('pointerdown',nextPress,true);
    document.removeEventListener('pointerup',release,true);
    document.removeEventListener('pointercancel',release,true);
    document.removeEventListener('click',consume,true);
    document.removeEventListener('contextmenu',consume,true);
  };
  const nextPress=()=>cleanup();
  const release=e=>{
    if(e.pointerId!==pointerId)return;
    clearTimeout(timeout);
    timeout=setTimeout(cleanup,800);
  };
  const consume=e=>{
    // Do not consume keyboard-activated clicks.
    if(e.type==='click'&&e.detail===0)return;
    e.preventDefault();e.stopImmediatePropagation();
    if(e.type==='click')cleanup();
  };
  document.addEventListener('pointerdown',nextPress,true);
  document.addEventListener('pointerup',release,true);
  document.addEventListener('pointercancel',release,true);
  document.addEventListener('click',consume,true);
  document.addEventListener('contextmenu',consume,true);
  timeout=setTimeout(cleanup,30000);
}

 // Shared touch context-menu gesture. Mouse right-click remains native to React.
 export function useLongPressMenu(){
   const pending=useRef(null), suppressed=useRef(null);
   const cancel=()=>{if(pending.current){clearTimeout(pending.current.timer);pending.current=null;}};
   useEffect(()=>()=>{if(pending.current)clearTimeout(pending.current.timer);},[]);
   return (open,tap)=>({
     style:{userSelect:'none',WebkitUserSelect:'none',WebkitTouchCallout:'none'},
     onPointerDown:e=>{
       if(e.pointerType!=='touch'&&e.pointerType!=='pen')return;
       cancel();suppressed.current=null;
       const target=e.currentTarget,x=e.clientX,y=e.clientY,id=e.pointerId;
       pending.current={id,x,y,timer:setTimeout(()=>{
         pending.current=null;suppressed.current={target,until:Date.now()+1500};
         guardLongPressRelease(id);
         open({clientX:x,clientY:y,preventDefault(){}});
       },500)};
     },
     onPointerMove:e=>{const p=pending.current;if(p&&p.id===e.pointerId&&Math.hypot(e.clientX-p.x,e.clientY-p.y)>10)cancel();},
     onPointerUp:cancel,onPointerCancel:cancel,onPointerLeave:cancel,
     onContextMenu:e=>{e.preventDefault();if(e.button===2&&e.nativeEvent?.pointerType!=='touch'&&e.nativeEvent?.pointerType!=='pen'){cancel();suppressed.current=null;open(e);return;}if(pending.current||suppressed.current?.target===e.currentTarget&&Date.now()<suppressed.current.until)return;open(e);},
     onClick:e=>{if(suppressed.current?.target===e.currentTarget&&Date.now()<suppressed.current.until){e.preventDefault();e.stopPropagation();suppressed.current=null;return;}tap?.(e);}
   });
 }
