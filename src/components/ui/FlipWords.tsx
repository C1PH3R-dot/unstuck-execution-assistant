import {useEffect, useState} from 'react';
import {AnimatePresence, motion, useReducedMotion} from 'motion/react';
import {cn} from '../../utils';

export interface FlipWordsProps {
  words: readonly string[];
  duration?: number;
  className?: string;
}

/** Decorative word rotation; callers should provide stable accessible text. */
export function FlipWords({words, duration = 3200, className}: FlipWordsProps) {
  const reduceMotion = useReducedMotion();
  const safeWords = words.map((word) => word.trim()).filter(Boolean);
  const wordsKey = safeWords.join('\u0000');
  const [wordIndex, setWordIndex] = useState(0);
  const shouldAnimate = reduceMotion === false && safeWords.length > 1;

  useEffect(() => {
    setWordIndex(0);
    if (!shouldAnimate) return;

    const interval = window.setInterval(() => {
      setWordIndex((index) => (index + 1) % safeWords.length);
    }, Math.max(1200, duration));
    return () => window.clearInterval(interval);
  }, [duration, safeWords.length, wordsKey, shouldAnimate]);

  if (safeWords.length === 0) return null;

  const word = safeWords[wordIndex % safeWords.length];
  if (!shouldAnimate) {
    return <span aria-hidden="true" className={cn('inline-block', className)}>{safeWords[0]}</span>;
  }

  return (
    <span aria-hidden="true" className={cn('inline-grid min-w-[7.5ch] align-baseline', className)}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={word}
          initial={{opacity: 0, y: 8, filter: 'blur(5px)'}}
          animate={{opacity: 1, y: 0, filter: 'blur(0px)'}}
          exit={{opacity: 0, y: -8, filter: 'blur(5px)'}}
          transition={{duration: 0.28, ease: [0.16, 1, 0.3, 1]}}
          className="col-start-1 row-start-1 inline-block"
        >
          {word}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
