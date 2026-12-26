export interface CanvasStage {
  el: HTMLCanvasElement;
  g: CanvasRenderingContext2D;
  /** CSS pixels, updated on resize. */
  width: number;
  height: number;
  /** Clears the canvas and resets the transform to CSS pixels. Returns false if it has no size. */
  begin(): boolean;
  destroy(): void;
}

/** A canvas that fills `parent`, which must have a definite size and non-static position. */
export function createCanvas(parent: HTMLElement, onResize?: (width: number, height: number) => void): CanvasStage {
  const el = document.createElement('canvas');
  el.className = 'fill-canvas';
  parent.append(el);
  const g = el.getContext('2d')!;
  let ratio = 1;
  const stage: CanvasStage = {
    el, g, width: 0, height: 0,
    begin() {
      if (stage.width === 0 || stage.height === 0) return false;
      g.setTransform(ratio, 0, 0, ratio, 0, 0);
      g.clearRect(0, 0, stage.width, stage.height);
      return true;
    },
    destroy() {
      observer.disconnect();
      el.remove();
    },
  };
  const resize = () => {
    ratio = window.devicePixelRatio || 1;
    stage.width = parent.clientWidth;
    stage.height = parent.clientHeight;
    el.width = Math.round(stage.width * ratio);
    el.height = Math.round(stage.height * ratio);
    onResize?.(stage.width, stage.height);
  };
  const observer = new ResizeObserver(resize);
  observer.observe(parent);
  resize();
  return stage;
}
