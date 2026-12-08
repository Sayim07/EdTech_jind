import * as cloud from 'cim-cloud';

/** The records client. Loaded this way so screens can ask for just what they use. */
export async function getDb(_name?: string) {
  return { ...cloud, database: cloud.db };
}
