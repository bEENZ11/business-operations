import type { ToolCtx, ToolResult } from '../agent/tools.js';

/**
 * Our own app connections (Gmail, Google Calendar, Google Sheets, Outlook, Xero and so on).
 *
 * Each integration is a small module that says who it is, whether a user has connected it, and which tools
 * it gives the bots. It replaces the third-party connector service the upstream project used, so every
 * action a bot can take in a client's apps is code we wrote and can read.
 *
 * Tool names must start with the integration id and an underscore, e.g. `gmail_list_messages`, so the
 * approval system and the UI can tell which app a tool belongs to.
 */

export interface IntegrationTool {
  /** `<integration id>_<action>`, lowercase, e.g. `gmail_create_draft`. */
  name: string;
  description: string;
  /** JSON Schema for the arguments. */
  parameters: Record<string, unknown>;
  /** Label shown in the activity line while the tool runs, e.g. "Reading the inbox". */
  label: string;
  /**
   * True only for tools that read and never change anything. Everything else needs the user's approval
   * by default (they can choose "always allow" per tool).
   */
  readOnly: boolean;
  run(args: any, ctx: ToolCtx): Promise<ToolResult>;
}

export interface Integration {
  /** Short lowercase id, e.g. `gmail`. Also the prefix of every tool name. */
  id: string;
  /** Display name, e.g. "Gmail". */
  name: string;
  description: string;
  /** Optional logo URL for the Apps screen and approval cards. */
  logo?: string;
  categories?: string[];
  /** Has this user connected the app (signed in, granted access)? */
  isConnected(userId: string): Promise<boolean>;
  /**
   * Start a connection for this user. Returns a URL to send them to (for an OAuth sign-in), or nothing
   * when the integration needs no sign-in.
   */
  connect?(userId: string, opts: { callbackUrl: string }): Promise<{ redirectUrl?: string }>;
  /** Finish an OAuth sign-in from the callback's query parameters. */
  completeConnect?(userId: string, query: Record<string, string>): Promise<void>;
  disconnect?(userId: string): Promise<void>;
  tools: IntegrationTool[];
}
