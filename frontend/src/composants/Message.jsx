// type : "erreur" (carton rouge) | "info" | "succes"
export default function Message({ type = "info", children }) {
  if (!children) return null;
  return (
    <p className={`message message-${type}`} role={type === "erreur" ? "alert" : "status"}>
      {children}
    </p>
  );
}
