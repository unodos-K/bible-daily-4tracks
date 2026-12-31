import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { HandHeart, HeartHandshake } from 'lucide-react';
import { FriendFeedItem } from '@/lib/social';

interface LikeButtonProps {
  item: Pick<FriendFeedItem, "is_liked_by_me" | "like_count" | "liked_by_users">;
  feed?: boolean;
  onLike: () => void | Promise<void>;
  disabled?: boolean;
  viewerId?: string;
}

export default function LikeButton({ item, onLike, disabled = false, viewerId, feed = false }: LikeButtonProps) {
  const [showTooltip, setShowTooltip] = useState(false);
  const pressTimer = useRef<NodeJS.Timeout | null>(null);
  const hideTimer = useRef<NodeJS.Timeout | null>(null);
  const isLongPress = useRef(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listButtonRef = useRef<HTMLButtonElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);

  const [tooltipPos, setTooltipPos] = useState<{ top: number; left: number } | null>(null);

  useEffect(() => {
    const updatePos = () => {
      if (showTooltip && buttonRef.current) {
        const rect = buttonRef.current.getBoundingClientRect();
        setTooltipPos({
          top: window.scrollY + rect.top - 8,
          left: window.scrollX + Math.min(window.innerWidth - 8, Math.max(200, rect.right))
        });
      }
    };
    
    updatePos();
    if (showTooltip) {
      window.addEventListener('resize', updatePos, { passive: true });
      window.addEventListener('scroll', updatePos, true);
    }
    return () => {
      window.removeEventListener('resize', updatePos);
      window.removeEventListener('scroll', updatePos, true);
    };
  }, [showTooltip]);

  useEffect(() => () => {
    if (pressTimer.current) clearTimeout(pressTimer.current);
    if (hideTimer.current) clearTimeout(hideTimer.current);
  }, []);

  const handleMouseEnter = () => {
    if (!('ontouchstart' in window)) {
      if (hideTimer.current) clearTimeout(hideTimer.current);
      setShowTooltip(true);
    }
  };

  const handleMouseLeave = () => {
    if (!('ontouchstart' in window)) {
      setShowTooltip(false);
    }
  };

  const handleTouchStart = () => {
    isLongPress.current = false;
    if (hideTimer.current) clearTimeout(hideTimer.current);
    
    pressTimer.current = setTimeout(() => {
      isLongPress.current = true;
      setShowTooltip(true);
    }, 500);
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (pressTimer.current) clearTimeout(pressTimer.current);
    
    if (isLongPress.current) {
      if (e.cancelable) e.preventDefault();
      hideTimer.current = setTimeout(() => {
        setShowTooltip(false);
      }, 2500);
    }
  };
  
  const handleTouchMove = () => {
    if (pressTimer.current) clearTimeout(pressTimer.current);
  };

  const handleClick = (e: React.MouseEvent) => {
    if (isLongPress.current) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    setShowTooltip(false);
    onLike();
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    if (isLongPress.current || ('ontouchstart' in window)) {
      e.preventDefault();
    }
  };

  const likers = item.liked_by_users || [];

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent | TouchEvent) => {
      if (showTooltip) {
        const target = e.target as Node;
        if (buttonRef.current && buttonRef.current.contains(target)) return;
        if (listButtonRef.current && listButtonRef.current.contains(target)) return;
        if (tooltipRef.current && tooltipRef.current.contains(target)) return;
        setShowTooltip(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, [showTooltip]);

  return (
    <>
      <div data-v2-like-button={feed ? undefined : true} className={`inline-flex shrink-0 items-center ${feed && item.is_liked_by_me ? "text-emerald-700 dark:text-emerald-300" : ""}`}>
      <button 
        ref={buttonRef}
        aria-label={item.is_liked_by_me ? `아멘 취소, 현재 ${item.like_count}명` : `아멘 보내기, 현재 ${item.like_count}명`}
        aria-pressed={item.is_liked_by_me}
        onClick={handleClick}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onTouchMove={handleTouchMove}
        onContextMenu={handleContextMenu}
        disabled={disabled}
        className={feed ? "flex min-h-11 items-center gap-1.5 font-semibold" : `flex items-center justify-center px-2 py-1.5 rounded-l-full transition-colors select-none ${
          item.is_liked_by_me 
            ? "bg-red-50 dark:bg-red-950/30 text-red-500" 
            : "bg-stone-100 dark:bg-stone-800 text-stone-500 hover:bg-stone-200 dark:hover:bg-stone-700"
        }`}
        style={{ WebkitTouchCallout: 'none', WebkitUserSelect: 'none', userSelect: 'none' }}
      >
        {feed ? <><HeartHandshake aria-hidden size={18} />아멘</> : <HandHeart size={16} fill={item.is_liked_by_me ? "currentColor" : "none"} />}
      </button>
      <button
        ref={listButtonRef}
        type="button"
        aria-label={`아멘 한 사람 ${item.like_count}명 보기`}
        onClick={(event) => { event.stopPropagation(); setShowTooltip((current) => !current); }}
        className={feed ? "min-h-11 min-w-11 pl-2 text-left tabular-nums" : `min-w-7 rounded-r-full px-1.5 py-1.5 text-xs font-bold transition-colors ${item.is_liked_by_me ? "bg-red-50 text-red-500 dark:bg-red-950/30" : "bg-stone-100 text-stone-500 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-400 dark:hover:bg-stone-700"}`}
      >{item.like_count}</button>
      </div>

      {showTooltip && tooltipPos && typeof document !== 'undefined' && createPortal(
        <div 
          data-v2-like-tooltip
          ref={tooltipRef}
          className="absolute z-[9999] w-48 p-3 bg-stone-800 dark:bg-stone-100 text-white dark:text-stone-900 text-xs rounded-2xl shadow-xl animate-in fade-in zoom-in-95 duration-200 pointer-events-auto origin-bottom-right"
          style={{ 
            top: `${tooltipPos.top}px`, 
            left: `${tooltipPos.left}px`,
            transform: 'translate(-100%, -100%)'
          }}
        >
          <div className="font-bold mb-2 opacity-90 border-b border-stone-600 dark:border-stone-300 pb-1.5 flex justify-between items-center">
            <span>아멘 한 사람</span>
            <span className="bg-stone-700 dark:bg-stone-200 px-1.5 py-0.5 rounded text-[10px]">{likers.length}</span>
          </div>
          <div className="max-h-32 overflow-y-auto flex flex-wrap gap-1.5 font-medium pr-1">
            {likers.length > 0 ? (
              likers.map(u => (
                <span key={u.id} className="bg-stone-700 dark:bg-stone-200 px-2 py-1 rounded-lg text-[11px] whitespace-nowrap">
                  {u.id === viewerId ? '나' : u.name}
                </span>
              ))
            ) : (
              <span className="opacity-70 py-1 text-center w-full block">아직 없어요. 첫 아멘을 보내주세요!</span>
            )}
          </div>
          {/* Arrow */}
          <div className="absolute top-full right-6 -mt-1.5 w-3 h-3 bg-stone-800 dark:bg-stone-100 transform rotate-45 rounded-sm"></div>
        </div>,
        document.body
      )}
    </>
  );
}
