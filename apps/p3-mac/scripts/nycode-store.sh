# shellcheck shell=sh
# The macOS app's WebKit data store of a Nycode, for scripts that clean up after Pis they made (sourced, defines
# `nycode_store`). Tested by NycodeKit's NycodeStoreScriptTests against NycodeDataStore.swift.
#
#   nycode_store <data directory>   prints the path of the store of the Nycode in that directory and succeeds, or prints
#                               nothing and fails
#
# The store's identifier is NycodeDataStore.swift's: the first 16 bytes of SHA-256 of `p3:` and the directory's resolved
# path, as a lowercase UUID. Only a complete identifier names a path (Astra, review round 23: a hash that failed named
# the directory of every Nycode's store, which the caller removed).
nycode_store() {
  nycode_store_directory=$(cd "$1" && pwd -P) || return 1
  nycode_store_hash=$(printf 'p3:%s' "$nycode_store_directory" | shasum -a 256) || return 1
  nycode_store_id=$(printf '%s' "$nycode_store_hash" | cut -c1-32 | sed -E 's/^(.{8})(.{4})(.{4})(.{4})(.{12})$/\1-\2-\3-\4-\5/')
  # One line of 36 characters, and that a UUID (Astra, review round 24: a match on one line of several passed).
  [ "${#nycode_store_id}" -eq 36 ] || return 1
  printf '%s\n' "$nycode_store_id" | grep -Eqx '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}' || return 1
  echo "$HOME/Library/WebKit/com.earendil.pi.dev/WebsiteDataStore/$nycode_store_id"
}
