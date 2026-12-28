'use client';

import { motion } from 'framer-motion';
import Lottie from 'lottie-react';
import Image from 'next/image';
import { useEffect, useState } from 'react';
import { MarkdownRenderer } from '@/components/ui/MarkdownRenderer';
import { getLottieUrl } from '@/utils/lottie-utils';

export interface VocationalBannerProps {
  title?: string;
  subtitle?: string;
  backgroundImage?: string;
  lottieUrl?: string;
  backgroundOpacity?: 'light' | 'medium' | 'dark';
  titleColor?: 'primary' | 'secondary' | 'accent';
  subtitleColor?: 'primary' | 'secondary' | 'accent';
  animationSize?: 'sm' | 'md' | 'lg' | 'xl';
}

const opacityVariants = {
  light: 'opacity-10',
  medium: 'opacity-20',
  dark: 'opacity-30',
};

const colorVariants = {
  text: {
    primary: 'text-primary',
    secondary: 'text-secondary',
    accent: 'text-accent',
  },
};

const animationSizeVariants = {
  sm: 'w-48 h-48',
  md: 'w-64 h-64',
  lg: 'w-80 h-80',
  xl: 'w-96 h-96',
};

export default function VocationalBanner({
  title = '',
  subtitle = '',
  backgroundImage = '',
  lottieUrl = '',
  backgroundOpacity = 'medium',
  titleColor = 'primary',
  subtitleColor = 'secondary',
  animationSize = 'md',
}: VocationalBannerProps) {
  const [animationData, setAnimationData] = useState(null);

  useEffect(() => {
    if (!title && !subtitle) return;
    if (lottieUrl && lottieUrl.trim() !== '') {
      const finalUrl = getLottieUrl(lottieUrl);

      fetch(finalUrl)
        .then((res) => res.json())
        .then((data) => {
          if (data) {
            setAnimationData(data);
          }
        })
        .catch((err) => {
          console.error('[VocationalBanner] Erro ao carregar Lottie:', err);
          setAnimationData(null);
        });
    }
  }, [lottieUrl, title, subtitle]);

  // Não renderizar se não tiver conteúdo essencial
  if (!title && !subtitle) {
    return null;
  }

  return (
    <section className="relative w-full h-screen">
      {backgroundImage && backgroundImage.trim() !== '' && (
        <Image
          src={backgroundImage}
          alt="Imagem de fundo"
          fill
          className={`object-cover ${opacityVariants[backgroundOpacity]}`}
        />
      )}
      <div className="relative z-10 flex flex-col items-center justify-center h-full px-6 text-center">
        <motion.h1
          initial={{ opacity: 0, y: -40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className={`text-4xl md:text-6xl font-bold ${colorVariants.text[titleColor]} drop-shadow`}
        >
          <MarkdownRenderer content={title} as="span" inline />
        </motion.h1>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.6 }}
          className={`mt-4 text-lg md:text-xl ${colorVariants.text[subtitleColor]} drop-shadow`}
        >
          <MarkdownRenderer content={subtitle} as="span" inline />
        </motion.div>
        {animationData && (
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.6, duration: 0.6 }}
            className={`mt-6 ${animationSizeVariants[animationSize]}`}
          >
            <Lottie animationData={animationData} loop />
          </motion.div>
        )}
      </div>
    </section>
  );
}
