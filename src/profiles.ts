/**
 * Tool profiles for the Godot MCP server.
 *
 * By default the server exposes its full tool catalog (154 tools, ~26K tokens
 * of tool-definition JSON) to the calling model on every session. Most
 * projects only ever touch a small subset of those tools. Profiles let a
 * deployment restrict the advertised/callable tool set via environment
 * variables, without changing any default behavior when unset.
 *
 * Env-var contract (see resolveEnabledTools):
 *   GODOT_MCP_TOOLS   comma-separated explicit tool allowlist (highest precedence)
 *   GODOT_MCP_PROFILE named preset (used only if GODOT_MCP_TOOLS is unset)
 *   (neither set)      null -> no filter, all tools enabled (today's behavior)
 */

/**
 * Named tool presets. 'full' is intentionally NOT a key here: it means "no
 * filter" and is handled as a special case in resolveEnabledTools(), since
 * this module doesn't own the authoritative list of all registered tool
 * names (that list is built once in index.ts and passed in by the caller).
 */
export const PROFILES: Record<string, string[]> = {
  // A tiny, high-value set for running a project and diagnosing it from the
  // outside: start/stop, read output/errors, inspect via eval, and see it.
  minimal: [
    'run_project',
    'stop_project',
    'get_debug_output',
    'get_godot_version',
    'game_get_errors',
    'game_eval',
    'game_screenshot',
  ],

  // "Debug-console prototype" profile: the minimal set plus enough scene/
  // node/property introspection and input simulation to drive and debug a
  // running game end-to-end without the 130+ specialized authoring tools.
  dcproto: [
    'run_project',
    'stop_project',
    'get_debug_output',
    'get_godot_version',
    'game_get_errors',
    'game_get_logs',
    'game_screenshot',
    'game_change_scene',
    'game_eval',
    'game_get_scene_tree',
    'game_get_node_info',
    'game_get_property',
    'game_set_property',
    'game_call_method',
    'game_find_nodes_by_class',
    'game_key_press',
    'game_gamepad',
    'game_probe',
    'game_measure',
    'game_await',
    'game_press_and_observe',
  ],
};

/**
 * Resolve the set of tool names that should be enabled for this server
 * process, based on environment variables.
 *
 * Precedence: GODOT_MCP_TOOLS > GODOT_MCP_PROFILE > null.
 * Returns null when no filter should be applied (i.e. all tools enabled —
 * the default, backward-compatible behavior).
 *
 * Unknown tool names (in either the explicit allowlist or a named preset)
 * are warned about via console.error and dropped rather than causing a
 * crash or an empty tool set.
 *
 * @param allToolNames The full list of tool names actually registered by
 *   the server, used to validate/filter allowlist and preset entries.
 */
export function resolveEnabledTools(allToolNames: string[]): string[] | null {
  const explicit = process.env.GODOT_MCP_TOOLS;
  if (explicit && explicit.trim().length > 0) {
    const requested = explicit
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    const valid: string[] = [];
    for (const name of requested) {
      if (allToolNames.includes(name)) {
        valid.push(name);
      } else {
        console.error(`[SERVER] GODOT_MCP_TOOLS: unknown tool name "${name}" ignored.`);
      }
    }
    return valid;
  }

  const profile = process.env.GODOT_MCP_PROFILE;
  if (profile && profile.trim().length > 0) {
    const profileName = profile.trim();

    if (profileName === 'full') {
      return null;
    }

    const preset = PROFILES[profileName];
    if (!preset) {
      console.error(
        `[SERVER] GODOT_MCP_PROFILE: unknown profile "${profileName}"; falling back to all tools. ` +
        `Known profiles: full, ${Object.keys(PROFILES).join(', ')}`
      );
      return null;
    }

    const valid: string[] = [];
    for (const name of preset) {
      if (allToolNames.includes(name)) {
        valid.push(name);
      } else {
        console.error(`[SERVER] GODOT_MCP_PROFILE "${profileName}": tool "${name}" is not registered; skipping.`);
      }
    }
    return valid;
  }

  return null;
}
