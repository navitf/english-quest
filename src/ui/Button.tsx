import type { ButtonHTMLAttributes, ComponentChildren } from 'preact';

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'class' | 'className'> & {
  variant?: 'primary' | 'secondary';
  class?: string;
  children?: ComponentChildren;
};

export function Button({ variant = 'secondary', class: extra, children, ...rest }: Props) {
  const cls = `btn btn-${variant}${extra ? ` ${extra}` : ''}`;
  return (
    <button type="button" class={cls} {...rest}>
      {children}
    </button>
  );
}
