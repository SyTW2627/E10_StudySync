import Image from 'next/image';
import { cn } from '@/lib/utils';

type IconName = 'crown' | 'flame' | 'moon' | 'sunrise' | 'zap';

interface CustomIconProps {
  name: IconName;
  className?: string;
  size?: number;
}

export function CustomIcon({ name, className, size = 24 }: CustomIconProps) {
  return (
    <div 
      className={cn("inline-flex items-center justify-center shrink-0", className)}
      style={{ width: size, height: size }}
    >
      <Image
        src={`/icons/${name}.svg`}
        alt={`${name} icon`}
        width={size}
        height={size}
        className="w-full h-full object-contain"
      />
    </div>
  );
}