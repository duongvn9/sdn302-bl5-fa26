import { useLayoutEffect, useRef, useState } from 'react';

export default function AdminScrollArea({ as: Viewport, className, children, ...viewportProps }) {
  const viewportRef = useRef(null);
  const contentRef = useRef(null);
  const trackRef = useRef(null);
  const dragRef = useRef(null);
  const [thumb, setThumb] = useState(null);
  const [dragging, setDragging] = useState(false);

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    const track = trackRef.current;

    function scrollFromTrack(event) {
      if (event.ctrlKey) return;

      const { deltaMode, deltaY } = event;
      if (!deltaY) return;

      let unit = 1;
      if (deltaMode === WheelEvent.DOM_DELTA_LINE) {
        unit = Number.parseFloat(getComputedStyle(viewport).lineHeight) || 16;
      } else if (deltaMode === WheelEvent.DOM_DELTA_PAGE) {
        unit = viewport.clientHeight;
      }

      event.preventDefault();
      viewport.scrollBy({ top: deltaY * unit, behavior: 'instant' });
    }

    function updateThumb() {
      const { clientHeight, scrollHeight, scrollTop } = viewport;
      const maxScroll = scrollHeight - clientHeight;
      if (maxScroll <= 0 || clientHeight === 0) {
        setThumb(null);
        return;
      }

      const height = Math.min(clientHeight, Math.max(24, clientHeight ** 2 / scrollHeight));
      const top = (scrollTop / maxScroll) * (clientHeight - height);
      setThumb({ height, top });
    }

    const observer = new ResizeObserver(updateThumb);
    observer.observe(viewport);
    observer.observe(contentRef.current);
    viewport.addEventListener('scroll', updateThumb, { passive: true });
    track.addEventListener('wheel', scrollFromTrack, { passive: false });
    updateThumb();

    return () => {
      observer.disconnect();
      viewport.removeEventListener('scroll', updateThumb);
      track.removeEventListener('wheel', scrollFromTrack);
    };
  }, []);

  function scrollToPointer(event, offset) {
    const viewport = viewportRef.current;
    const track = event.currentTarget.getBoundingClientRect();
    const travel = track.height - thumb.height;
    if (travel <= 0) return;
    const ratio = (event.clientY - track.top - offset) / travel;
    viewport.scrollTop = ratio * (viewport.scrollHeight - viewport.clientHeight);
  }

  function startDrag(event) {
    if (event.button !== 0 || !thumb) return;
    event.preventDefault();
    const trackTop = event.currentTarget.getBoundingClientRect().top;
    const pointerOnThumb = event.clientY - trackTop - thumb.top;
    const offset = pointerOnThumb >= 0 && pointerOnThumb <= thumb.height ? pointerOnThumb : thumb.height / 2;
    dragRef.current = { id: event.pointerId, offset };
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
    scrollToPointer(event, offset);
  }

  function moveDrag(event) {
    const drag = dragRef.current;
    if (drag?.id === event.pointerId && thumb) scrollToPointer(event, drag.offset);
  }

  function endDrag(event) {
    if (dragRef.current?.id !== event.pointerId) return;
    dragRef.current = null;
    setDragging(false);
  }

  return (
    <div className="admin-scroll-area">
      <Viewport ref={viewportRef} className={`admin-scroll-viewport ${className}`} {...viewportProps}>
        <div ref={contentRef} className="admin-scroll-content">{children}</div>
      </Viewport>
      <div ref={trackRef} className="admin-scroll-track" hidden={!thumb} aria-hidden="true"
        data-dragging={dragging ? '' : undefined}
        onPointerDown={startDrag} onPointerMove={moveDrag} onLostPointerCapture={endDrag}>
        {thumb && (
          <div className="admin-scroll-thumb" style={{ height: thumb.height, transform: `translateY(${thumb.top}px)` }} />
        )}
      </div>
    </div>
  );
}
