import { Component, type ErrorInfo, type ReactNode, type ButtonHTMLAttributes, type InputHTMLAttributes } from 'react';

export function Button({ variant = 'primary', className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' }) { return <button className={`ui-button ui-button-${variant} ${className}`.trim()} {...props} />; }
export function Input(props: InputHTMLAttributes<HTMLInputElement>) { return <input className={`ui-input ${props.className ?? ''}`.trim()} {...props} />; }
export function FormField({ label, htmlFor, hint, error, children }: { label: string; htmlFor: string; hint?: string; error?: string; children: ReactNode }) { return <div className="ui-field"><label htmlFor={htmlFor}>{label}</label>{children}{error ? <p className="ui-field-error" role="alert">{error}</p> : hint ? <p className="ui-field-hint" id={`${htmlFor}-hint`}>{hint}</p> : null}</div>; }
export function Card({ children, className = '' }: { children: ReactNode; className?: string }) { return <section className={`ui-card ${className}`.trim()}>{children}</section>; }
export function DataTable({ children, label }: { children: ReactNode; label: string }) { return <div className="ui-table-wrap"><table aria-label={label}>{children}</table></div>; }
export function Modal({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) { return <div className="ui-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="ui-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><header><h2 id="modal-title">{title}</h2><button className="ui-close" aria-label="Close dialog" onClick={onClose}>×</button></header>{children}</section></div>; }
export function Toast({ children, variant = 'info' }: { children: ReactNode; variant?: 'info' | 'success' | 'error' }) { return <div className={`ui-toast ui-toast-${variant}`} role={variant === 'error' ? 'alert' : 'status'}>{children}</div>; }
export function LoadingState({ label = 'Loading…' }: { label?: string }) { return <div className="ui-state" role="status" aria-live="polite"><span className="ui-spinner" aria-hidden="true" />{label}</div>; }
export function EmptyState({ title, children }: { title: string; children?: ReactNode }) { return <div className="ui-state ui-empty"><strong>{title}</strong>{children && <p>{children}</p>}</div>; }
export function ErrorState({ title = 'Something went wrong', children }: { title?: string; children?: ReactNode }) { return <div className="ui-state ui-error" role="alert"><strong>{title}</strong>{children && <p>{children}</p>}</div>; }
export class ErrorBoundary extends Component<{ children: ReactNode; fallback?: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: Error, info: ErrorInfo) { console.error('UI rendering failed', error, info.componentStack); }
  render() { return this.state.failed ? this.props.fallback ?? <ErrorState title="This page could not be displayed">Try refreshing the page.</ErrorState> : this.props.children; }
}
