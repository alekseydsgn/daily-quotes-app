import { useState, useEffect, forwardRef, useMemo, useCallback } from 'react';
import { useSwipeable } from 'react-swipeable';
import { motion, AnimatePresence } from 'motion/react';
import svgPathsHone from '../imports/Hone/svg-paths';
import svgPathsFavourites from '../imports/Favourites/svg-paths';
import svgPathsSettings from '../imports/Settings/svg-paths';
import svgPathsHeartOff from '../imports/TablerHeartOff/svg-paths';
import svgPathsShare from '../imports/MynauiShare/svg-paths';
import quotesText from '../imports/Quote.txt?raw';

interface Quote {
  id: number;
  text: string;
  author: string;
}

// Утилита для безопасной работы с localStorage
const safeLocalStorage = {
  getItem: (key: string): string | null => {
    try {
      return localStorage.getItem(key);
    } catch (e) {
      console.warn('localStorage недоступен:', e);
      return null;
    }
  },
  setItem: (key: string, value: string): void => {
    try {
      localStorage.setItem(key, value);
    } catch (e) {
      console.warn('Не удалось сохранить в localStorage:', e);
    }
  }
};

const parseQuotes = (text: string): Quote[] => {
  return text
    .split('\n')
    .filter(line => line.trim())
    .map((line, index) => {
      const match = line.match(/^(.+)\s+—\s+(.+)$/);
      if (match) {
        return {
          id: index + 1,
          text: match[1].trim(),
          author: match[2].trim()
        };
      }
      return {
        id: index + 1,
        text: line.trim(),
        author: 'Неизвестный автор'
      };
    });
};

const quotes: Quote[] = parseQuotes(quotesText);

type Screen = 'main' | 'favorites' | 'settings';
type Theme = 'dark' | 'light';

export default function App() {
  const [currentScreen, setCurrentScreen] = useState<Screen>('main');
  const [currentQuoteIndex, setCurrentQuoteIndex] = useState(0);
  const [favorites, setFavorites] = useState<number[]>([]);
  const [showOnlyFavorites, setShowOnlyFavorites] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [theme, setTheme] = useState<Theme>('dark');
  const [swipeDirection, setSwipeDirection] = useState<'left' | 'right' | null>(null);
  const [isSwipingUp, setIsSwipingUp] = useState(false);
  const [heartPulse, setHeartPulse] = useState(false);

  useEffect(() => {
    const svgFavicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect fill="black" width="512" height="512"/><path fill="white" d="M0 0V354L188.815 177V0H0ZM236.185 0V354L425 177V0H236.185Z"/></svg>`;
    const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgFavicon)}`;
    let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!link) {
      link = document.createElement('link');
      link.rel = 'icon';
      document.head.appendChild(link);
    }
    link.type = 'image/svg+xml';
    link.href = url;
    document.title = 'icon';
  }, []);

  useEffect(() => {
    const setAppHeight = () => {
      const vh = window.visualViewport?.height ?? window.innerHeight;
      document.documentElement.style.setProperty('--app-height', `${vh}px`);
    };

    setAppHeight();

    const vv = window.visualViewport;
    if (vv) {
      vv.addEventListener('resize', setAppHeight);
      vv.addEventListener('scroll', setAppHeight);
    } else {
      window.addEventListener('resize', setAppHeight);
      window.addEventListener('orientationchange', setAppHeight);
    }

    return () => {
      const vv = window.visualViewport;
      if (vv) {
        vv.removeEventListener('resize', setAppHeight);
        vv.removeEventListener('scroll', setAppHeight);
      } else {
        window.removeEventListener('resize', setAppHeight);
        window.removeEventListener('orientationchange', setAppHeight);
      }
    };
  }, []);

  useEffect(() => {
    const savedFavorites = safeLocalStorage.getItem('favorites');
    if (savedFavorites) {
      try {
        setFavorites(JSON.parse(savedFavorites));
      } catch (e) {
        console.warn('Ошибка парсинга избранного:', e);
      }
    }

    const savedShowOnlyFavorites = safeLocalStorage.getItem('showOnlyFavorites');
    if (savedShowOnlyFavorites) {
      try {
        setShowOnlyFavorites(JSON.parse(savedShowOnlyFavorites));
      } catch (e) {
        console.warn('Ошибка парсинга настройки отображения:', e);
      }
    }

    const savedTheme = safeLocalStorage.getItem('theme') as Theme;
    if (savedTheme && (savedTheme === 'dark' || savedTheme === 'light')) {
      setTheme(savedTheme);
    }

    const hasSeenOnboarding = safeLocalStorage.getItem('hasSeenOnboarding');
    if (!hasSeenOnboarding) {
      safeLocalStorage.setItem('hasSeenOnboarding', 'true');
    }

    const today = new Date().toDateString();
    const lastDate = safeLocalStorage.getItem('lastDate');

    if (lastDate !== today) {
      const daysSinceEpoch = Math.floor(Date.now() / (1000 * 60 * 60 * 24));
      setCurrentQuoteIndex(daysSinceEpoch % quotes.length);
      safeLocalStorage.setItem('lastDate', today);
    } else {
      const savedIndex = safeLocalStorage.getItem('currentQuoteIndex');
      if (savedIndex) {
        const parsedIndex = parseInt(savedIndex, 10);
        if (!isNaN(parsedIndex)) {
          setCurrentQuoteIndex(parsedIndex);
        }
      }
    }
  }, []);

  useEffect(() => {
    safeLocalStorage.setItem('currentQuoteIndex', currentQuoteIndex.toString());
  }, [currentQuoteIndex]);

  // Мемоизация отфильтрованных цитат для оптимизации производительности
  const displayQuotes = useMemo(() => {
    return showOnlyFavorites
      ? quotes.filter(q => favorites.includes(q.id))
      : quotes;
  }, [showOnlyFavorites, favorites]);

  const handlePrevQuote = useCallback(() => {
    setSwipeDirection('right');
    setCurrentQuoteIndex((prev) => (prev - 1 + displayQuotes.length) % displayQuotes.length);
  }, [displayQuotes.length]);

  const handleNextQuote = useCallback(() => {
    setSwipeDirection('left');
    setCurrentQuoteIndex((prev) => (prev + 1) % displayQuotes.length);
  }, [displayQuotes.length]);

  const handleAddToFavorites = useCallback(() => {
    const currentQuote = displayQuotes[currentQuoteIndex];

    if (!currentQuote || favorites.includes(currentQuote.id)) {
      return;
    }

    setIsSwipingUp(true);
    setHeartPulse(true);

    const timer1 = setTimeout(() => {
      const newFavorites = [...favorites, currentQuote.id];
      setFavorites(newFavorites);
      safeLocalStorage.setItem('favorites', JSON.stringify(newFavorites));
      setIsSwipingUp(false);
    }, 500);

    const timer2 = setTimeout(() => {
      setHeartPulse(false);
    }, 800);

    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
    };
  }, [displayQuotes, currentQuoteIndex, favorites]);

  const handleRemoveFromFavorites = useCallback((id: number) => {
    const newFavorites = favorites.filter(fav => fav !== id);
    setFavorites(newFavorites);
    safeLocalStorage.setItem('favorites', JSON.stringify(newFavorites));
  }, [favorites]);

  const handleShare = useCallback(async () => {
    const currentQuote = displayQuotes[currentQuoteIndex];
    if (!currentQuote) return;

    const shareData = {
      title: 'Цитата дня',
      text: `${currentQuote.text}\n— ${currentQuote.author}`
    };

    // Проверка поддержки Web Share API
    if (navigator.share && navigator.canShare && navigator.canShare(shareData)) {
      try {
        await navigator.share(shareData);
      } catch (err) {
        // Пользователь отменил шаринг или произошла ошибка
        if ((err as Error).name !== 'AbortError') {
          console.warn('Ошибка при попытке поделиться:', err);
          // Fallback к копированию в буфер обмена
          copyToClipboard(shareData.text);
        }
      }
    } else {
      // Fallback для браузеров без Web Share API
      copyToClipboard(shareData.text);
    }
  }, [displayQuotes, currentQuoteIndex]);

  const copyToClipboard = useCallback(async (text: string) => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        alert('Цитата скопирована в буфер обмена');
      } catch (err) {
        console.warn('Ошибка копирования:', err);
        // Старый метод для совместимости
        fallbackCopyToClipboard(text);
      }
    } else {
      fallbackCopyToClipboard(text);
    }
  }, []);

  const fallbackCopyToClipboard = (text: string) => {
    const textArea = document.createElement('textarea');
    textArea.value = text;
    textArea.style.position = 'fixed';
    textArea.style.left = '-999999px';
    textArea.setAttribute('aria-hidden', 'true');
    document.body.appendChild(textArea);
    textArea.select();
    try {
      document.execCommand('copy');
      alert('Цитата скопирована в буфер обмена');
    } catch (err) {
      console.error('Ошибка копирования:', err);
      alert(text);
    }
    document.body.removeChild(textArea);
  };

  const toggleShowOnlyFavorites = useCallback((value: boolean) => {
    setShowOnlyFavorites(value);
    safeLocalStorage.setItem('showOnlyFavorites', JSON.stringify(value));
    if (value) {
      setCurrentQuoteIndex(0);
    }
  }, []);

  const toggleTheme = useCallback((newTheme: Theme) => {
    setTheme(newTheme);
    safeLocalStorage.setItem('theme', newTheme);
  }, []);

  const closeOnboarding = useCallback(() => {
    setShowOnboarding(false);
    safeLocalStorage.setItem('hasSeenOnboarding', 'true');
  }, []);

  const handlers = useSwipeable({
    onSwipedLeft: () => currentScreen === 'main' && handleNextQuote(),
    onSwipedRight: () => currentScreen === 'main' && handlePrevQuote(),
    onSwipedUp: () => currentScreen === 'main' && handleAddToFavorites(),
    trackMouse: true,
    preventScrollOnSwipe: true,
    trackTouch: true
  });

  const currentQuote = useMemo(() => {
    return displayQuotes[currentQuoteIndex] || quotes[0];
  }, [displayQuotes, currentQuoteIndex]);

  const formattedDate = useMemo(() => {
    const days = ['ВС', 'ПН', 'ВТ', 'СР', 'ЧТ', 'ПТ', 'СБ'];
    const months = ['ЯНВ', 'ФЕВ', 'МАР', 'АПР', 'МАЙ', 'ИЮН', 'ИЮЛ', 'АВГ', 'СЕН', 'ОКТ', 'НОЯ', 'ДЕК'];
    const date = new Date();
    return `${days[date.getDay()]}, ${months[date.getMonth()]} ${date.getDate()}`;
  }, []);

  const bgColor = theme === 'dark' ? 'bg-[#000000]' : 'bg-[#f5f5f5]';
  const bgColorOuter = theme === 'dark' ? 'bg-[#000000]' : 'bg-gray-200';
  const textPrimary = theme === 'dark' ? 'text-[rgba(255,255,255,0.8)]' : 'text-[rgba(0,0,0,0.85)]';
  const textSecondary = theme === 'dark' ? 'text-[rgba(255,255,255,0.3)]' : 'text-[rgba(0,0,0,0.4)]';

  return (
    <div className={`${bgColorOuter} flex items-center justify-center`} style={{ minHeight: 'var(--app-height)' }}>
      <div
        className={`relative w-full max-w-[440px] ${bgColor} overflow-hidden`}
        role="application"
        aria-label="Приложение цитаты дня"
        style={{
          height: 'var(--app-height)',
          paddingTop: 'env(safe-area-inset-top)',
          paddingBottom: 'env(safe-area-inset-bottom)',
          paddingLeft: 'env(safe-area-inset-left)',
          paddingRight: 'env(safe-area-inset-right)',
        }}
      >
        {currentScreen === 'main' && (
          <div {...handlers} className="relative size-full">
            <div className="absolute content-stretch flex h-[64px] items-center justify-center left-0 overflow-clip px-[20px] py-[13px] top-0 w-full">
              <p className={`font-['JetBrains_Mono',sans-serif] font-normal leading-none text-[14px] ${textSecondary} text-center uppercase whitespace-nowrap`}>
                {formattedDate}
              </p>
            </div>

            <div className="-translate-x-1/2 -translate-y-1/2 absolute left-1/2 top-[calc(50%-9.5px)] w-[calc(100%-40px)] max-w-[360px]">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={currentQuoteIndex}
                  initial={{
                    x: swipeDirection === 'left' ? 300 : swipeDirection === 'right' ? -300 : 0,
                    opacity: 0
                  }}
                  animate={{
                    x: 0,
                    opacity: 1
                  }}
                  exit={{
                    x: swipeDirection === 'left' ? -300 : swipeDirection === 'right' ? 300 : 0,
                    opacity: 0
                  }}
                  transition={{
                    duration: 0.3,
                    ease: [0.4, 0, 0.2, 1]
                  }}
                  className="content-stretch flex flex-col gap-[32px] items-center text-center"
                >
                  <p className={`font-['Merriweather',serif] font-light leading-[1.3] text-[24px] ${textPrimary} w-full`}>
                    {currentQuote.text}
                  </p>
                  <p className={`font-['JetBrains_Mono',sans-serif] font-normal leading-none text-[14px] ${textSecondary} uppercase w-full`}>
                    {currentQuote.author}
                  </p>
                </motion.div>
              </AnimatePresence>

              {isSwipingUp && (
                <motion.div
                  initial={{ y: 0, opacity: 1 }}
                  animate={{ y: -250, opacity: 0 }}
                  transition={{
                    duration: 0.5,
                    ease: [0.4, 0, 0.6, 1]
                  }}
                  className="absolute inset-0 content-stretch flex flex-col gap-[32px] items-center text-center pointer-events-none"
                  style={{ zIndex: 10 }}
                >
                  <p className={`font-['Merriweather',serif] font-light leading-[1.3] text-[24px] ${textPrimary} w-full`}>
                    {currentQuote.text}
                  </p>
                  <p className={`font-['JetBrains_Mono',sans-serif] font-normal leading-none text-[14px] ${textSecondary} uppercase w-full`}>
                    {currentQuote.author}
                  </p>
                </motion.div>
              )}
            </div>

            <BottomBar
              theme={theme}
              heartPulse={heartPulse}
              onHeartClick={() => setCurrentScreen('favorites')}
              onMenuClick={() => setCurrentScreen('settings')}
              onShareClick={handleShare}
            />
          </div>
        )}

        {currentScreen === 'favorites' && (
          <FavoritesScreen
            theme={theme}
            favorites={favorites}
            quotes={quotes}
            onBack={() => setCurrentScreen('main')}
            onRemove={handleRemoveFromFavorites}
            onShareClick={handleShare}
            onSettingsClick={() => setCurrentScreen('settings')}
          />
        )}

        {currentScreen === 'settings' && (
          <SettingsScreen
            theme={theme}
            showOnlyFavorites={showOnlyFavorites}
            onToggleShowOnlyFavorites={toggleShowOnlyFavorites}
            onToggleTheme={toggleTheme}
            onBack={() => setCurrentScreen('main')}
            onShowOnboarding={() => setShowOnboarding(true)}
            onShareClick={handleShare}
            onFavoritesClick={() => setCurrentScreen('favorites')}
          />
        )}

        {showOnboarding && <OnboardingOverlay theme={theme} onClose={closeOnboarding} />}
      </div>
    </div>
  );
}

function BottomBar({ theme, heartPulse, onHeartClick, onMenuClick, onShareClick }: {
  theme: Theme;
  heartPulse: boolean;
  onHeartClick: () => void;
  onMenuClick: () => void;
  onShareClick: () => void;
}) {
  const bgColor = theme === 'dark' ? 'bg-[rgba(255,255,255,0.01)]' : 'bg-[rgba(0,0,0,0.02)]';
  const borderColor = theme === 'dark' ? 'border-[rgba(255,255,255,0.08)]' : 'border-[rgba(0,0,0,0.1)]';
  const iconColor = theme === 'dark' ? 'white' : '#333';
  const fillColor = theme === 'dark' ? '#D9D9D9' : '#333';

  return (
    <nav
      className={`-translate-x-1/2 absolute backdrop-blur-[20px] ${bgColor} bottom-[24px] content-stretch flex gap-[20px] items-center justify-center left-[calc(50%+0.5px)] px-[24px] py-[14px] rounded-[200px]`}
      aria-label="Основная навигация"
    >
      <div aria-hidden className={`absolute border ${borderColor} border-solid inset-0 pointer-events-none rounded-[200px]`} />

      <button
        onClick={onHeartClick}
        className="relative shrink-0 size-[20px]"
        aria-label="Избранное"
        type="button"
      >
        <motion.svg
          className="absolute block inset-0 size-full"
          fill="none"
          preserveAspectRatio="none"
          viewBox="0 0 20 20"
          aria-hidden="true"
          animate={{
            scale: heartPulse ? [1, 1.2, 1] : 1,
          }}
          transition={{
            duration: 0.4,
            ease: [0.4, 0, 0.2, 1]
          }}
        >
          <motion.g
            initial={{ opacity: 0.6 }}
            animate={{
              opacity: heartPulse ? 1 : 0.6
            }}
            transition={{
              duration: 0.3
            }}
          >
            <path
              d={svgPathsHone.p36a05b00}
              stroke={iconColor}
              fill={heartPulse ? iconColor : 'none'}
            />
          </motion.g>
        </motion.svg>
      </button>

      <button
        onClick={onMenuClick}
        className="relative shrink-0 size-[20px]"
        aria-label="Настройки"
        type="button"
      >
        <svg className="absolute block inset-0 size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 20 20" aria-hidden="true">
          <g opacity="0.6">
            <path d={svgPathsHone.p1c7d6480} fill={fillColor} />
          </g>
        </svg>
      </button>

      <button
        onClick={onShareClick}
        className="relative shrink-0 size-[20px]"
        aria-label="Поделиться"
        type="button"
      >
        <svg className="absolute block inset-0 size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 20 20" aria-hidden="true">
          <g opacity="0.6">
            <path d={svgPathsHone.p3254bb00} stroke={iconColor} strokeLinecap="round" strokeLinejoin="round" />
          </g>
        </svg>
      </button>
    </nav>
  );
}

const FavoriteQuoteCard = forwardRef<HTMLDivElement, {
  quote: Quote;
  theme: Theme;
  onRemove: (id: number) => void;
  onShare: (quote: Quote) => void;
}>(({ quote, theme, onRemove, onShare }, ref) => {
  const [swipeX, setSwipeX] = useState(0);
  const [isSwiping, setIsSwiping] = useState(false);

  const textSecondary = useMemo(() =>
    theme === 'dark' ? 'text-[rgba(255,255,255,0.3)]' : 'text-[rgba(0,0,0,0.4)]',
    [theme]
  );
  const textPrimary = useMemo(() =>
    theme === 'dark' ? 'text-[rgba(255,255,255,0.8)]' : 'text-[rgba(0,0,0,0.85)]',
    [theme]
  );
  const cardBg = useMemo(() =>
    theme === 'dark' ? 'bg-[rgba(255,255,255,0.01)]' : 'bg-[rgba(0,0,0,0.02)]',
    [theme]
  );
  const cardBorder = useMemo(() =>
    theme === 'dark' ? 'border-[rgba(255,255,255,0.08)]' : 'border-[rgba(0,0,0,0.1)]',
    [theme]
  );
  const iconColor = useMemo(() =>
    theme === 'dark' ? 'rgba(255,255,255,0.6)' : 'rgba(0,0,0,0.6)',
    [theme]
  );

  const handleSwipedLeft = useCallback(() => {
    setIsSwiping(false);
    setSwipeX(0);
    onRemove(quote.id);
  }, [quote.id, onRemove]);

  const handleSwipedRight = useCallback(() => {
    setIsSwiping(false);
    setSwipeX(0);
    onShare(quote);
  }, [quote, onShare]);

  const handleSwiped = useCallback(() => {
    setIsSwiping(false);
    setSwipeX(0);
  }, []);

  const handleSwiping = useCallback((eventData: { deltaX: number }) => {
    setIsSwiping(true);
    setSwipeX(Math.max(Math.min(eventData.deltaX, 100), -100));
  }, []);

  const swipeHandlers = useSwipeable({
    onSwiping: handleSwiping,
    onSwipedLeft: handleSwipedLeft,
    onSwipedRight: handleSwipedRight,
    onSwiped: handleSwiped,
    trackMouse: true,
    preventScrollOnSwipe: true
  });

  const swipeProgress = useMemo(() => Math.min(Math.abs(swipeX) / 100, 1), [swipeX]);
  const iconOpacity = useMemo(() => Math.min(swipeProgress * 2, 1), [swipeProgress]);
  const iconScale = useMemo(() => 0.7 + (swipeProgress * 0.3), [swipeProgress]);
  const iconXOffset = useMemo(() => swipeX * 0.4, [swipeX]);

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -300 }}
      transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }}
      className="relative w-full shrink-0"
    >
      <div className="relative w-full">
        {swipeX < 0 && (
          <motion.div
            className="absolute top-1/2 -translate-y-1/2 pointer-events-none size-[20px] z-0"
            style={{
              right: -30
            }}
            animate={{
              x: iconXOffset,
              opacity: iconOpacity,
              scale: iconScale
            }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
          >
            <svg className="absolute block inset-0 size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 20 20">
              <path d={svgPathsHeartOff.p1c0bb600} stroke={iconColor} strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </motion.div>
        )}

        {swipeX > 0 && (
          <motion.div
            className="absolute top-1/2 -translate-y-1/2 pointer-events-none size-[20px] z-0"
            style={{
              left: -30
            }}
            animate={{
              x: iconXOffset,
              opacity: iconOpacity,
              scale: iconScale
            }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
          >
            <svg className="absolute block inset-0 size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 20 20">
              <path d={svgPathsShare.p3254bb00} stroke={iconColor} strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </motion.div>
        )}

        <motion.div
          {...swipeHandlers}
          animate={{ x: swipeX }}
          transition={{ type: "spring", stiffness: 300, damping: 30 }}
          className={`${cardBg} relative rounded-[6px] w-full z-10`}
        >
          <div aria-hidden className={`absolute border ${cardBorder} border-solid inset-0 pointer-events-none rounded-[6px]`} />
          <div className="content-stretch flex flex-col gap-[16px] items-start p-[24px] relative size-full">
            <p className={`font-['Merriweather',serif] font-light leading-[1.3] text-[18px] ${textPrimary} w-full`} style={{ fontVariationSettings: "'wdth' 100" }}>
              {quote.text}
            </p>
            <p className={`font-['JetBrains_Mono',sans-serif] font-normal leading-none text-[12px] ${textSecondary} uppercase w-full`}>
              {quote.author}
            </p>
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
});

FavoriteQuoteCard.displayName = 'FavoriteQuoteCard';

function FavoritesScreen({ theme, favorites, quotes, onBack, onRemove, onShareClick, onSettingsClick }: {
  theme: Theme;
  favorites: number[];
  quotes: Quote[];
  onBack: () => void;
  onRemove: (id: number) => void;
  onShareClick: () => void;
  onSettingsClick: () => void;
}) {
  const favoriteQuotes = useMemo(() =>
    quotes.filter(q => favorites.includes(q.id)),
    [quotes, favorites]
  );

  const textSecondary = useMemo(() =>
    theme === 'dark' ? 'text-[rgba(255,255,255,0.3)]' : 'text-[rgba(0,0,0,0.4)]',
    [theme]
  );
  const cardBg = useMemo(() =>
    theme === 'dark' ? 'bg-[rgba(255,255,255,0.01)]' : 'bg-[rgba(0,0,0,0.02)]',
    [theme]
  );
  const cardBorder = useMemo(() =>
    theme === 'dark' ? 'border-[rgba(255,255,255,0.08)]' : 'border-[rgba(0,0,0,0.1)]',
    [theme]
  );

  const handleShare = useCallback(async (quote: Quote) => {
    const shareData = {
      title: 'Цитата дня',
      text: `${quote.text}\n— ${quote.author}`
    };

    if (navigator.share && navigator.canShare && navigator.canShare(shareData)) {
      try {
        await navigator.share(shareData);
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          console.warn('Ошибка при попытке поделиться:', err);
          copyToClipboardFallback(shareData.text);
        }
      }
    } else {
      copyToClipboardFallback(shareData.text);
    }
  }, []);

  const copyToClipboardFallback = useCallback(async (text: string) => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        alert('Цитата скопирована в буфер обмена');
      } catch (err) {
        console.warn('Ошибка копирования:', err);
        fallbackTextCopy(text);
      }
    } else {
      fallbackTextCopy(text);
    }
  }, []);

  const fallbackTextCopy = (text: string) => {
    const textArea = document.createElement('textarea');
    textArea.value = text;
    textArea.style.position = 'fixed';
    textArea.style.left = '-999999px';
    textArea.setAttribute('aria-hidden', 'true');
    document.body.appendChild(textArea);
    textArea.select();
    try {
      document.execCommand('copy');
      alert('Цитата скопирована в буфер обмена');
    } catch (err) {
      console.error('Ошибка копирования:', err);
      alert(text);
    }
    document.body.removeChild(textArea);
  };

  return (
    <div className="relative size-full">
      <div className="absolute content-stretch flex h-[64px] items-center justify-center left-0 overflow-clip px-[20px] py-[13px] top-0 w-full">
        <p className={`font-['JetBrains_Mono',sans-serif] font-normal leading-none text-[14px] ${textSecondary} text-center uppercase whitespace-nowrap`}>
          Избранное
        </p>
      </div>

      <div className="absolute content-stretch flex flex-col gap-[12px] items-center left-1/2 -translate-x-1/2 top-[88px] w-[calc(100%-40px)] max-w-[360px] bottom-0 overflow-y-auto pb-[120px]">
        {favoriteQuotes.length === 0 ? (
          <div className="flex items-center justify-center w-full h-full">
            <p className={`font-['JetBrains_Mono',sans-serif] text-[14px] ${textSecondary}`}>
              Нет избранных цитат
            </p>
          </div>
        ) : (
          <AnimatePresence mode="popLayout">
            {favoriteQuotes.map((quote) => (
              <FavoriteQuoteCard
                key={quote.id}
                quote={quote}
                theme={theme}
                onRemove={onRemove}
                onShare={handleShare}
              />
            ))}
          </AnimatePresence>
        )}
      </div>

      <nav
        className={`-translate-x-1/2 absolute backdrop-blur-[20px] ${cardBg} bottom-[24px] content-stretch flex gap-[20px] items-center justify-center left-[calc(50%+0.5px)] px-[24px] py-[14px] rounded-[200px] z-20`}
        aria-label="Навигация избранного"
      >
        <div aria-hidden className={`absolute border ${cardBorder} border-solid inset-0 pointer-events-none rounded-[200px]`} />

        <button
          onClick={onBack}
          className="block cursor-pointer opacity-60 overflow-clip relative shrink-0 size-[20px]"
          aria-label="Вернуться назад"
          type="button"
        >
          <div className="-translate-y-1/2 absolute flex items-center justify-center left-[-2.73px] size-[25.47px] top-1/2">
            <div className="flex-none rotate-45">
              <svg className="size-[18.01px]" fill="none" preserveAspectRatio="none" viewBox="0 0 18.0098 18.0098" aria-hidden="true">
                <path d={svgPathsFavourites.p3eb16980} stroke={theme === 'dark' ? 'white' : '#333'} />
                <path d={svgPathsFavourites.p19de5780} stroke={theme === 'dark' ? 'white' : '#333'} />
              </svg>
            </div>
          </div>
        </button>

        <button
          onClick={onSettingsClick}
          className="relative shrink-0 size-[20px]"
          aria-label="Настройки"
          type="button"
        >
          <svg className="absolute block inset-0 size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 20 20" aria-hidden="true">
            <g opacity="0.6">
              <path d={svgPathsFavourites.p1c7d6480} fill={theme === 'dark' ? '#D9D9D9' : '#333'} />
            </g>
          </svg>
        </button>

        <button
          className="relative shrink-0 size-[20px] cursor-default"
          aria-label="Поделиться (недоступно)"
          disabled
          type="button"
        >
          <svg className="absolute block inset-0 size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 20 20" aria-hidden="true">
            <g opacity="0.3">
              <path d={svgPathsFavourites.p3254bb00} stroke={theme === 'dark' ? 'white' : '#333'} strokeLinecap="round" strokeLinejoin="round" />
            </g>
          </svg>
        </button>
      </nav>
    </div>
  );
}

function SettingsScreen({ theme, showOnlyFavorites, onToggleShowOnlyFavorites, onToggleTheme, onBack, onShowOnboarding, onShareClick, onFavoritesClick }: {
  theme: Theme;
  showOnlyFavorites: boolean;
  onToggleShowOnlyFavorites: (value: boolean) => void;
  onToggleTheme: (theme: Theme) => void;
  onBack: () => void;
  onShowOnboarding: () => void;
  onShareClick: () => void;
  onFavoritesClick: () => void;
}) {
  const textSecondary = useMemo(() =>
    theme === 'dark' ? 'text-[rgba(255,255,255,0.3)]' : 'text-[rgba(0,0,0,0.4)]',
    [theme]
  );
  const textPrimary = useMemo(() =>
    theme === 'dark' ? 'text-[rgba(255,255,255,0.8)]' : 'text-[rgba(0,0,0,0.85)]',
    [theme]
  );
  const cardBg = useMemo(() =>
    theme === 'dark' ? 'bg-[rgba(255,255,255,0.01)]' : 'bg-[rgba(0,0,0,0.02)]',
    [theme]
  );
  const cardBorder = useMemo(() =>
    theme === 'dark' ? 'border-[rgba(255,255,255,0.08)]' : 'border-[rgba(0,0,0,0.1)]',
    [theme]
  );
  const radioColor = useMemo(() =>
    theme === 'dark' ? 'white' : '#333',
    [theme]
  );
  const radioFillColor = useMemo(() =>
    theme === 'dark' ? '#D9D9D9' : '#333',
    [theme]
  );

  return (
    <div className="relative size-full">
      <div className="absolute content-stretch flex h-[64px] items-center justify-center left-0 overflow-clip px-[20px] py-[13px] top-0 w-full">
        <p className={`font-['JetBrains_Mono',sans-serif] font-normal leading-none text-[14px] ${textSecondary} text-center uppercase whitespace-nowrap`}>
          Настройки
        </p>
      </div>

      <div className="absolute content-stretch flex flex-col gap-[32px] items-start left-1/2 -translate-x-1/2 top-[88px] w-[calc(100%-40px)] max-w-[360px]">
        <div className="content-stretch flex flex-col gap-[12px] items-start w-full">
          <p className={`font-['JetBrains_Mono',sans-serif] font-normal leading-none text-[12px] ${textSecondary} uppercase whitespace-nowrap`}>
            РЕЖИМ ОТОБРАЖЕНИЯ
          </p>
          <div className="relative rounded-[6px] w-full">
            <div className="content-stretch flex flex-col items-start overflow-clip rounded-[inherit]">
              <button
                onClick={() => onToggleShowOnlyFavorites(true)}
                className={`${cardBg} w-full border-b ${cardBorder}`}
              >
                <div className="content-stretch flex gap-[20px] items-center px-[20px] py-[18px]">
                  <p className={`flex-[1_0_0] font-['JetBrains_Mono',sans-serif] font-normal leading-[1.2] min-w-px text-[16px] ${textPrimary} text-left`}>
                    Показывать только избранные цитаты
                  </p>
                  <div className="relative shrink-0 size-[16px]">
                    <svg className="absolute block inset-0 size-full" fill="none" viewBox="0 0 16 16">
                      <g opacity={showOnlyFavorites ? "0.8" : "0.4"}>
                        {showOnlyFavorites ? (
                          <circle cx="8" cy="8" fill={radioColor} r="5" />
                        ) : (
                          <circle cx="8" cy="8" r="4.5" stroke={radioColor} />
                        )}
                      </g>
                    </svg>
                  </div>
                </div>
              </button>

              <button
                onClick={() => onToggleShowOnlyFavorites(false)}
                className={`${cardBg} w-full`}
              >
                <div className="content-stretch flex gap-[20px] items-center px-[20px] py-[18px]">
                  <p className={`flex-[1_0_0] font-['JetBrains_Mono',sans-serif] font-normal leading-[1.2] min-w-px text-[16px] ${textPrimary} text-left`}>
                    Показывать все цитаты
                  </p>
                  <div className="relative shrink-0 size-[16px]">
                    <svg className="absolute block inset-0 size-full" fill="none" viewBox="0 0 16 16">
                      <g opacity={!showOnlyFavorites ? "0.8" : "0.4"}>
                        {!showOnlyFavorites ? (
                          <circle cx="8" cy="8" fill={radioColor} r="5" />
                        ) : (
                          <circle cx="8" cy="8" r="4.5" stroke={radioColor} />
                        )}
                      </g>
                    </svg>
                  </div>
                </div>
              </button>
            </div>
            <div aria-hidden className={`absolute border ${cardBorder} border-solid inset-0 pointer-events-none rounded-[6px]`} />
          </div>
        </div>

        <div className="content-stretch flex flex-col gap-[12px] items-start w-full">
          <p className={`font-['JetBrains_Mono',sans-serif] font-normal leading-none text-[12px] ${textSecondary} uppercase whitespace-nowrap`}>
            ТЕМA
          </p>
          <div className="relative rounded-[6px] w-full">
            <div className="content-stretch flex flex-col items-start overflow-clip rounded-[inherit]">
              <button
                onClick={() => onToggleTheme('dark')}
                className={`${cardBg} w-full border-b ${cardBorder}`}
              >
                <div className="content-stretch flex gap-[20px] items-center px-[20px] py-[18px]">
                  <p className={`flex-[1_0_0] font-['JetBrains_Mono',sans-serif] font-normal leading-[1.2] min-w-px text-[16px] ${textPrimary} text-left`}>
                    Тёмная тема
                  </p>
                  <div className="relative shrink-0 size-[16px]">
                    <svg className="absolute block inset-0 size-full" fill="none" viewBox="0 0 16 16">
                      <g opacity={theme === 'dark' ? "0.8" : "0.4"}>
                        {theme === 'dark' ? (
                          <circle cx="8" cy="8" fill={radioFillColor} r="5" />
                        ) : (
                          <circle cx="8" cy="8" r="4.5" stroke={radioColor} />
                        )}
                      </g>
                    </svg>
                  </div>
                </div>
              </button>

              <button
                onClick={() => onToggleTheme('light')}
                className={`${cardBg} w-full`}
              >
                <div className="content-stretch flex gap-[20px] items-center px-[20px] py-[18px]">
                  <p className={`flex-[1_0_0] font-['JetBrains_Mono',sans-serif] font-normal leading-[1.2] min-w-px text-[16px] ${textPrimary} text-left`}>
                    Светлая тема
                  </p>
                  <div className="relative shrink-0 size-[16px]">
                    <svg className="absolute block inset-0 size-full" fill="none" viewBox="0 0 16 16">
                      <g opacity={theme === 'light' ? "0.8" : "0.4"}>
                        {theme === 'light' ? (
                          <circle cx="8" cy="8" fill={radioFillColor} r="5" />
                        ) : (
                          <circle cx="8" cy="8" r="4.5" stroke={radioColor} />
                        )}
                      </g>
                    </svg>
                  </div>
                </div>
              </button>
            </div>
            <div aria-hidden className={`absolute border ${cardBorder} border-solid inset-0 pointer-events-none rounded-[6px]`} />
          </div>
        </div>

        <div className="content-stretch flex flex-col gap-[12px] items-start w-full">
          <p className={`font-['JetBrains_Mono',sans-serif] font-normal leading-none text-[12px] ${textSecondary} uppercase whitespace-nowrap`}>
            Обучение
          </p>
          <div className={`${cardBg} relative rounded-[6px] w-full`}>
            <div aria-hidden className={`absolute border ${cardBorder} border-solid inset-0 pointer-events-none rounded-[6px]`} />
            <button
              onClick={onShowOnboarding}
              className="w-full"
            >
              <div className="content-stretch flex gap-[20px] items-center px-[20px] py-[18px]">
                <p className={`flex-[1_0_0] font-['JetBrains_Mono',sans-serif] font-normal leading-[1.2] min-w-px text-[16px] ${textPrimary} text-left`}>
                  Смотреть обучение
                </p>
                <div className="relative shrink-0 size-[16px]">
                  <svg className="absolute block inset-0 size-full" fill="none" viewBox="0 0 16 16">
                    <g opacity="0.6">
                      <rect height="15" rx="7.5" stroke={radioColor} width="15" x="0.5" y="0.5" />
                      <path d="M8 8L8 12" stroke={radioColor} />
                      <rect fill={radioColor} height="2" width="2" x="7" y="4" />
                    </g>
                  </svg>
                </div>
              </div>
            </button>
          </div>
        </div>
      </div>

      <nav
        className={`-translate-x-1/2 absolute backdrop-blur-[20px] ${cardBg} bottom-[24px] content-stretch flex gap-[20px] items-center justify-center left-[calc(50%+0.5px)] px-[24px] py-[14px] rounded-[200px]`}
        aria-label="Навигация настроек"
      >
        <div aria-hidden className={`absolute border ${cardBorder} border-solid inset-0 pointer-events-none rounded-[200px]`} />

        <button
          onClick={onFavoritesClick}
          className="relative shrink-0 size-[20px]"
          aria-label="Избранное"
          type="button"
        >
          <svg className="absolute block inset-0 size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 20 20" aria-hidden="true">
            <g opacity="0.6">
              <path d={svgPathsSettings.p36a05b00} stroke={radioColor} />
            </g>
          </svg>
        </button>

        <button
          onClick={onBack}
          className="opacity-60 relative shrink-0 size-[20px]"
          aria-label="Вернуться назад"
          type="button"
        >
          <div className="-translate-y-1/2 absolute flex items-center justify-center left-[-2.73px] size-[25.47px] top-1/2">
            <div className="flex-none rotate-45">
              <svg className="size-[18.01px]" fill="none" preserveAspectRatio="none" viewBox="0 0 18.0098 18.0098" aria-hidden="true">
                <path d={svgPathsSettings.p3eb16980} stroke={radioColor} />
                <path d={svgPathsSettings.p19de5780} stroke={radioColor} />
              </svg>
            </div>
          </div>
        </button>

        <button
          className="relative shrink-0 size-[20px] cursor-default"
          aria-label="Поделиться (недоступно)"
          disabled
          type="button"
        >
          <svg className="absolute block inset-0 size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 20 20" aria-hidden="true">
            <g opacity="0.3">
              <path d={svgPathsSettings.p3254bb00} stroke={radioColor} strokeLinecap="round" strokeLinejoin="round" />
            </g>
          </svg>
        </button>
      </nav>
    </div>
  );
}

function OnboardingOverlay({ theme, onClose }: { theme: Theme; onClose: () => void }) {
  const overlayBg = useMemo(() =>
    theme === 'dark' ? 'bg-[rgba(7,7,7,0.1)]' : 'bg-[rgba(245,245,245,0.1)]',
    [theme]
  );
  const cardBg = useMemo(() =>
    theme === 'dark' ? 'bg-[rgba(255,255,255,0.01)]' : 'bg-[rgba(0,0,0,0.02)]',
    [theme]
  );
  const cardBorder = useMemo(() =>
    theme === 'dark' ? 'border-[rgba(255,255,255,0.08)]' : 'border-[rgba(0,0,0,0.1)]',
    [theme]
  );
  const textPrimary = useMemo(() =>
    theme === 'dark' ? 'text-[rgba(255,255,255,0.8)]' : 'text-[rgba(0,0,0,0.85)]',
    [theme]
  );
  const iconColor = useMemo(() =>
    theme === 'dark' ? 'white' : '#333',
    [theme]
  );

  return (
    <>
      <div className={`absolute backdrop-blur-[20px] ${overlayBg} inset-0`} onClick={onClose} />

      <div className={`-translate-x-1/2 -translate-y-1/2 absolute backdrop-blur-[50px] ${cardBg} content-stretch flex items-center left-1/2 top-1/2 px-[20px] py-[18px] rounded-[4px] w-[calc(100%-40px)] max-w-[360px]`}>
        <div aria-hidden className={`absolute border ${cardBorder} border-solid inset-0 pointer-events-none rounded-[4px]`} />
        <div className={`flex-[1_0_0] font-['JetBrains_Mono',sans-serif] font-normal leading-[0] min-w-px opacity-80 relative text-[16px] ${textPrimary}`}>
          <p className="leading-[1.2] mb-[10px]">↑ Свайп вверх — добавить в избранное</p>
          <p className="leading-[1.2]">← → Свайп влево/вправо — предыдущая/следующая цитата</p>
        </div>
      </div>

      <button
        onClick={onClose}
        className="-translate-x-1/2 absolute left-[calc(50%+0.5px)] opacity-60 size-[20px] bottom-[38px]"
      >
        <div className="-translate-y-1/2 absolute flex items-center justify-center left-[-2.73px] size-[25.47px] top-1/2">
          <div className="flex-none rotate-45">
            <svg className="size-[18.01px]" fill="none" preserveAspectRatio="none" viewBox="0 0 18.0098 18.0098">
              <path d={svgPathsSettings.p3eb16980} stroke={iconColor} />
              <path d={svgPathsSettings.p19de5780} stroke={iconColor} />
            </svg>
          </div>
        </div>
      </button>
    </>
  );
}