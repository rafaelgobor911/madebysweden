"use client";

import Link from "next/link";
import { useActionState, useState } from "react";

import type { AccountFormState } from "@/app/(site)/conta/actions";
import { Callout } from "@/components/mbs/callout";
import { Honeypot } from "@/components/security/honeypot";
import { Turnstile } from "@/components/security/turnstile";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { suggestHandle } from "@/lib/members/rules";

type Action = (prev: AccountFormState, form: FormData) => Promise<AccountFormState>;

function Result({ state }: { state: AccountFormState }) {
  if (!state.message && !state.errors?.form) return null;
  return (
    <div aria-live="polite" className="grid gap-2">
      <Callout tone={state.ok ? "success" : "error"} title={state.message ?? state.errors!.form!}>
        {state.demoLink && (
          <p>
            Modo de demonstração (sem e-mail configurado):{" "}
            <a href={state.demoLink} className="font-bold underline underline-offset-4">
              abrir o link do e-mail
            </a>
            .
          </p>
        )}
      </Callout>
    </div>
  );
}

function Accept({ error, checked }: { error?: string; checked?: boolean }) {
  return (
    <div className="grid gap-1">
      <label className="flex min-h-11 items-start gap-3 pt-2">
        <input
          type="checkbox"
          name="accept"
          required
          defaultChecked={checked}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "accept-error" : undefined}
          className="mt-0.5 size-5 shrink-0 accent-primary"
        />
        <span>
          Li e aceito os{" "}
          <Link href="/termos" target="_blank" className="font-bold underline underline-offset-4">
            Termos de uso
          </Link>
          , a{" "}
          <Link
            href="/privacidade"
            target="_blank"
            className="font-bold underline underline-offset-4"
          >
            Política de privacidade
          </Link>{" "}
          e as{" "}
          <Link
            href="/regras-do-forum"
            target="_blank"
            className="font-bold underline underline-offset-4"
          >
            Regras do fórum
          </Link>
          .
        </span>
      </label>
      {error && (
        <p id="accept-error" className="text-meta font-medium text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

function NameAndHandle({
  values,
  errors,
  defaultName = "",
}: {
  values?: Record<string, string>;
  errors?: Record<string, string>;
  defaultName?: string;
}) {
  const [handle, setHandle] = useState(values?.handle ?? suggestHandle(defaultName));
  const [touched, setTouched] = useState(Boolean(values?.handle));
  return (
    <>
      <Field label="Nome" hint="Como você quer aparecer no site." error={errors?.name}>
        {(p) => (
          <Input
            {...p}
            name="name"
            autoComplete="name"
            required
            maxLength={80}
            defaultValue={values?.name ?? defaultName}
            onChange={(e) => {
              if (!touched) setHandle(suggestHandle(e.target.value));
            }}
          />
        )}
      </Field>
      <Field
        label="Apelido"
        hint={`Seu endereço no site: /u/${handle || "apelido"}. Letras minúsculas, números, ponto, hífen ou sublinhado.`}
        error={errors?.handle}
      >
        {(p) => (
          <Input
            {...p}
            name="handle"
            autoComplete="username"
            autoCapitalize="none"
            required
            maxLength={30}
            value={handle}
            onChange={(e) => {
              setTouched(true);
              setHandle(e.target.value.toLowerCase());
            }}
          />
        )}
      </Field>
    </>
  );
}

export function SignupForm({
  action,
  turnstileSiteKey,
}: {
  action: Action;
  turnstileSiteKey?: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  if (state.ok) return <Result state={state} />;
  const err = state.errors ?? {};
  return (
    <form action={formAction} className="relative grid gap-5" noValidate>
      <Honeypot />
      <Result state={state} />
      <NameAndHandle values={state.values} errors={err} />
      <Field label="E-mail" error={err.email}>
        {(p) => (
          <Input
            {...p}
            name="email"
            type="email"
            autoComplete="email"
            required
            defaultValue={state.values?.email}
          />
        )}
      </Field>
      <Field label="Senha" hint="Pelo menos 8 caracteres." error={err.password}>
        {(p) => (
          <Input {...p} name="password" type="password" autoComplete="new-password" required />
        )}
      </Field>
      <Accept error={err.accept} checked={state.values?.accept === "on"} />
      <Turnstile siteKey={turnstileSiteKey} />
      <Button type="submit" size="lg" disabled={pending} className="justify-self-start">
        {pending ? "Criando…" : "Criar conta"}
      </Button>
    </form>
  );
}

export function LoginForm({ action, next }: { action: Action; next: string }) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} className="grid gap-5" noValidate>
      <Result state={state} />
      <input type="hidden" name="next" value={next} />
      <Field label="E-mail">
        {(p) => (
          <Input
            {...p}
            name="email"
            type="email"
            autoComplete="email"
            required
            defaultValue={state.values?.email}
          />
        )}
      </Field>
      <Field label="Senha">
        {(p) => (
          <Input {...p} name="password" type="password" autoComplete="current-password" required />
        )}
      </Field>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? "Entrando…" : "Entrar"}
        </Button>
        <Link
          href="/senha"
          className="inline-flex min-h-11 items-center underline underline-offset-4"
        >
          Esqueci a senha
        </Link>
      </div>
    </form>
  );
}

/** One field (e-mail) and a button: magic link and forgotten password. */
export function EmailLinkForm({
  action,
  next,
  button,
}: {
  action: Action;
  next?: string;
  button: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} className="grid gap-4" noValidate>
      <Result state={state} />
      {next && <input type="hidden" name="next" value={next} />}
      {!state.ok && (
        <>
          <Field label="E-mail" error={state.errors?.email}>
            {(p) => (
              <Input
                {...p}
                name="email"
                type="email"
                autoComplete="email"
                required
                defaultValue={state.values?.email}
              />
            )}
          </Field>
          <Button type="submit" variant="outline" disabled={pending} className="justify-self-start">
            {pending ? "Enviando…" : button}
          </Button>
        </>
      )}
    </form>
  );
}

export function NewPasswordForm({ action }: { action: Action }) {
  const [state, formAction, pending] = useActionState(action, {});
  const err = state.errors ?? {};
  return (
    <form action={formAction} className="grid gap-5" noValidate>
      <Result state={state} />
      <Field label="Nova senha" hint="Pelo menos 8 caracteres." error={err.password}>
        {(p) => (
          <Input {...p} name="password" type="password" autoComplete="new-password" required />
        )}
      </Field>
      <Field label="Repita a nova senha" error={err.confirm}>
        {(p) => (
          <Input {...p} name="confirm" type="password" autoComplete="new-password" required />
        )}
      </Field>
      <Button type="submit" size="lg" disabled={pending} className="justify-self-start">
        {pending ? "Salvando…" : "Salvar nova senha"}
      </Button>
    </form>
  );
}

export function OnboardingForm({
  action,
  next,
  defaultName,
}: {
  action: Action;
  next: string;
  defaultName: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const err = state.errors ?? {};
  return (
    <form action={formAction} className="grid gap-5" noValidate>
      <Result state={state} />
      <input type="hidden" name="next" value={next} />
      <NameAndHandle values={state.values} errors={err} defaultName={defaultName} />
      <Accept error={err.accept} checked={state.values?.accept === "on"} />
      <Button type="submit" size="lg" disabled={pending} className="justify-self-start">
        {pending ? "Salvando…" : "Continuar"}
      </Button>
    </form>
  );
}
