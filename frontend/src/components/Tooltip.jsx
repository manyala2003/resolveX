export default function Tooltip({ text, children, position = 'top' }) {
  if (!text) return children;
  return (
    <div className="tip-wrap">
      {children}
      <span className="tip-box">{text}</span>
    </div>
  );
}