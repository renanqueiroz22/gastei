import React from 'react';
import {
  Building2,
  Car,
  Droplets,
  Fuel,
  MoreHorizontal,
  Package,
  Truck,
  Users,
  Utensils,
  Wrench,
  Zap,
} from 'lucide-react';
import {CATEGORY_STYLES, ExpenseCategory} from '../types/expense';

interface CategoryIconProps {
  category: ExpenseCategory | '';
  size?: 'sm' | 'md';
}

export const CategoryIcon: React.FC<CategoryIconProps> = ({category, size = 'md'}) => {
  const style =
    (category ? CATEGORY_STYLES[category] : undefined) ?? CATEGORY_STYLES.Outros;
  const boxClass = size === 'sm' ? 'h-8 w-8 rounded-lg' : 'h-10 w-10 rounded-xl';
  const iconClass = size === 'sm' ? 'h-4 w-4' : 'h-5 w-5';

  const renderIcon = () => {
    switch (category) {
      case 'Alimentação':
        return <Utensils className={iconClass} aria-hidden="true" />;
      case 'Mercadorias':
        return <Package className={iconClass} aria-hidden="true" />;
      case 'Fornecedores':
        return <Truck className={iconClass} aria-hidden="true" />;
      case 'Transporte':
        return <Car className={iconClass} aria-hidden="true" />;
      case 'Combustível':
        return <Fuel className={iconClass} aria-hidden="true" />;
      case 'Aluguel':
        return <Building2 className={iconClass} aria-hidden="true" />;
      case 'Energia':
        return <Zap className={iconClass} aria-hidden="true" />;
      case 'Água':
        return <Droplets className={iconClass} aria-hidden="true" />;
      case 'Funcionários':
        return <Users className={iconClass} aria-hidden="true" />;
      case 'Manutenção':
        return <Wrench className={iconClass} aria-hidden="true" />;
      case 'Outros':
      default:
        return <MoreHorizontal className={iconClass} aria-hidden="true" />;
    }
  };

  return (
    <div className={`flex shrink-0 items-center justify-center ${boxClass} ${style.bgTint}`}>
      {renderIcon()}
    </div>
  );
};
