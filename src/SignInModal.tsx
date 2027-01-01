"use client";
import { useState, FormEvent } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import ThemeToggle from "./ThemeToggle";
import s from "./SignInModal.module.css";

type Props = { supabase: SupabaseClient; open: boolean; onClose: () => void };

export default function SignInModal({ supabase, open, onClose }: Props) {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  if (!open) return null;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg("");
    const { data, error } = mode === "in"
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password });
    setBusy(false);
    if (error) setMsg(error.message);
    else if (data.session) onClose();
    else setMsg("Check your email to confirm your account.");
  }

  async function oauth(provider: "google" | "facebook") {
    const { error } = await supabase.auth.signInWithOAuth({
      provider, options: { redirectTo: window.location.origin },
    });
    if (error) setMsg(error.message);
  }

  async function forgot() {
    if (!email) return setMsg("Enter your email first.");
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
    setMsg(error ? error.message : "Password reset link sent to your email.");
  }

  return (
    <div className={s.overlay} onClick={onClose}>
      <div className={s.card} role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className={s.row}>
          <strong>IPSA ORBIT</strong>
          <span className={s.actions}>
            <ThemeToggle />
            <button type="button" className={s.round} onClick={onClose} aria-label="Close">×</button>
          </span>
        </div>
        <h2>{mode === "in" ? "Welcome back" : "Create your account"}</h2>
        <p>Enter your details to continue.</p>
        <div className={s.tabs}>
          <button type="button" className={mode === "in" ? s.on : ""} onClick={() => { setMode("in"); setMsg(""); }}>Sign in</button>
          <button type="button" className={mode === "up" ? s.on : ""} onClick={() => { setMode("up"); setMsg(""); }}>Create account</button>
        </div>
        <form onSubmit={submit}>
          <label htmlFor="si-email">Email</label>
          <input id="si-email" className={s.field} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <div className={s.row}>
            <label htmlFor="si-pass">Password</label>
            {mode === "in" && <button type="button" className={s.link} onClick={forgot}>Forgot password?</button>}
          </div>
          <div className={s.pass}>
            <input id="si-pass" className={s.field} type={show ? "text" : "password"} required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} />
            <button type="button" className={s.link} onClick={() => setShow(!show)}>{show ? "Hide" : "Show"}</button>
          </div>
          <button className={s.primary} disabled={busy}>{busy ? "Please wait…" : mode === "in" ? "Sign in" : "Create account"}</button>
        </form>
        {msg && <p role="status">{msg}</p>}
        <div className={s.or}>or continue with</div>
        <div className={s.social}>
          <button type="button" onClick={() => oauth("google")}>Google</button>
          <button type="button" onClick={() => oauth("facebook")}>Facebook</button>
        </div>
      </div>
    </div>
  );
}
