import React from 'react';
import {
  Bot,
  Box,
  Briefcase,
  Container,
  CreditCard,
  Database,
  FolderKanban,
  Globe,
  Hammer,
  HardDrive,
  Mail,
  MessageCircle,
  Server,
  Share2,
  Sparkles,
  Store,
  TrendingUp,
  Workflow,
} from 'lucide-react';
import type { ClaveIconoNodo } from './datosMapa';

interface PropiedadesIconoNodo {
  clave: ClaveIconoNodo;
  className?: string;
}

const MAPA_ICONOS: Record<ClaveIconoNodo, React.ComponentType<{ className?: string }>> = {
  store: Store,
  box: Box,
  bot: Bot,
  server: Server,
  database: Database,
  hardDrive: HardDrive,
  creditCard: CreditCard,
  mail: Mail,
  workflow: Workflow,
  container: Container,
  folder: FolderKanban,
  share: Share2,
  messageCircle: MessageCircle,
  trendingUp: TrendingUp,
  briefcase: Briefcase,
  sparkles: Sparkles,
  hammer: Hammer,
  globe: Globe,
};

export const IconoNodo: React.FC<PropiedadesIconoNodo> = ({ clave, className = 'w-4 h-4' }) => {
  const Componente = MAPA_ICONOS[clave];
  return <Componente className={className} />;
};
