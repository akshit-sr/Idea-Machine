import { useLayoutEffect, useRef, type Ref, type TextareaHTMLAttributes } from "react";

/** A text box that is always exactly as tall as its text. */
export function AutoText({ boxRef, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement> & { boxRef?: Ref<HTMLTextAreaElement> }) {
  const own = useRef<HTMLTextAreaElement | null>(null);
  useLayoutEffect(() => {
    const el = own.current!;
    const fit = () => {
      el.style.height = "0";
      el.style.height = `${el.scrollHeight}px`;
    };
    fit();
    let width = el.offsetWidth;
    const observer = new ResizeObserver(() => {
      if (el.offsetWidth !== width) {
        width = el.offsetWidth;
        fit();
      }
    });
    observer.observe(el);
    void document.fonts?.ready.then(fit);
    return () => observer.disconnect();
  }, [props.value, props.className, props.placeholder]);

  return (
    <textarea
      rows={1}
      {...props}
      ref={(el) => {
        own.current = el;
        if (typeof boxRef === "function") boxRef(el);
        else if (boxRef) boxRef.current = el;
      }}
    />
  );
}
