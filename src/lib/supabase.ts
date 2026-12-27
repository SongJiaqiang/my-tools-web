import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabasePublishableKey);

export const supabaseEnglishTools = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabasePublishableKey!, {
      db: { schema: 'english_tools' },
    })
  : null;

export interface GenZVocabRow {
  id: number;
  card_key: string;
  word: string;
  tts: string;
  ipa: string;
  pos: string;
  zh_meaning: string;
  en_meaning: string;
  examples: {
    sentence: string;
    fromTerm: string;
    fromUid: string;
    highlights: string[];
  }[];
  kind: 'genz' | 'decomposed';
  sources: string[];
  freq: number;
  vol: number | null;
  num: number | null;
  sort_order: number;
}

export async function fetchAllGenZVocabRows(): Promise<GenZVocabRow[]> {
  if (!supabaseEnglishTools) {
    throw new Error('Supabase client is not configured');
  }

  const pageSize = 1000;
  const rows: GenZVocabRow[] = [];
  let from = 0;

  while (true) {
    const { data, error } = await supabaseEnglishTools
      .from('gen_z_vocab')
      .select(
        'id, card_key, word, tts, ipa, pos, zh_meaning, en_meaning, examples, kind, sources, freq, vol, num, sort_order',
      )
      .order('sort_order', { ascending: true })
      .range(from, from + pageSize - 1);

    if (error) {
      throw new Error(error.message);
    }

    const batch = (data ?? []) as GenZVocabRow[];
    rows.push(...batch);
    if (batch.length < pageSize) break;
    from += pageSize;
  }

  return rows;
}
