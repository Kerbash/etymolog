import type {KeyboardCharacter} from "./types";

/**
 * Complete IPA (International Phonetic Alphabet) character set.
 * Organized by phonetic categories for easy navigation.
 */
export const IPA_CHARACTERS: KeyboardCharacter[] = [
    // ==================== CONSONANTS: PLOSIVES ====================
    {id: "ipa_p", label: "p", category: "Plosives", tags: ["consonant", "plosive", "voiceless", "bilabial"], metadata: {unicode: "U+0070", description: "Voiceless bilabial plosive", examples: ["pat", "spin", "tip"]}},
    {id: "ipa_b", label: "b", category: "Plosives", tags: ["consonant", "plosive", "voiced", "bilabial"], metadata: {unicode: "U+0062", description: "Voiced bilabial plosive", examples: ["bat", "rib"]}},
    {id: "ipa_t", label: "t", category: "Plosives", tags: ["consonant", "plosive", "voiceless", "alveolar"], metadata: {unicode: "U+0074", description: "Voiceless alveolar plosive", examples: ["top", "stick", "pot"]}},
    {id: "ipa_d", label: "d", category: "Plosives", tags: ["consonant", "plosive", "voiced", "alveolar"], metadata: {unicode: "U+0064", description: "Voiced alveolar plosive", examples: ["dog", "odd"]}},
    {id: "ipa_t_retroflex", label: "ʈ", category: "Plosives", tags: ["consonant", "plosive", "voiceless", "retroflex"], metadata: {unicode: "U+0288", description: "Voiceless retroflex plosive"}},
    {id: "ipa_d_retroflex", label: "ɖ", category: "Plosives", tags: ["consonant", "plosive", "voiced", "retroflex"], metadata: {unicode: "U+0256", description: "Voiced retroflex plosive"}},
    {id: "ipa_c", label: "c", category: "Plosives", tags: ["consonant", "plosive", "voiceless", "palatal"], metadata: {unicode: "U+0063", description: "Voiceless palatal plosive"}},
    {id: "ipa_barred_dotless_j", label: "ɟ", category: "Plosives", tags: ["consonant", "plosive", "voiced", "palatal"], metadata: {unicode: "U+025F", description: "Voiced palatal plosive"}},
    {id: "ipa_k", label: "k", category: "Plosives", tags: ["consonant", "plosive", "voiceless", "velar"], metadata: {unicode: "U+006B", description: "Voiceless velar plosive", examples: ["cat", "skill", "back"]}},
    {id: "ipa_g", label: "g", category: "Plosives", tags: ["consonant", "plosive", "voiced", "velar"], metadata: {unicode: "U+0067", description: "Voiced velar plosive", examples: ["go", "big"]}},
    {id: "ipa_q", label: "q", category: "Plosives", tags: ["consonant", "plosive", "voiceless", "uvular"], metadata: {unicode: "U+0071", description: "Voiceless uvular plosive"}},
    {id: "ipa_G_small_cap", label: "ɢ", category: "Plosives", tags: ["consonant", "plosive", "voiced", "uvular"], metadata: {unicode: "U+0262", description: "Voiced uvular plosive"}},
    {id: "ipa_glottal_stop", label: "ʔ", category: "Plosives", tags: ["consonant", "plosive", "voiceless", "glottal"], metadata: {unicode: "U+0294", description: "Glottal stop", examples: ["uh-oh"]}},

    // ==================== CONSONANTS: NASALS ====================
    {id: "ipa_m", label: "m", category: "Nasals", tags: ["consonant", "nasal", "voiced", "bilabial"], metadata: {unicode: "U+006D", description: "Voiced bilabial nasal", examples: ["man", "ham"]}},
    {id: "ipa_m_labiodental", label: "ɱ", category: "Nasals", tags: ["consonant", "nasal", "voiced", "labiodental"], metadata: {unicode: "U+0271", description: "Voiced labiodental nasal"}},
    {id: "ipa_n", label: "n", category: "Nasals", tags: ["consonant", "nasal", "voiced", "alveolar"], metadata: {unicode: "U+006E", description: "Voiced alveolar nasal", examples: ["no", "pan"]}},
    {id: "ipa_n_retroflex", label: "ɳ", category: "Nasals", tags: ["consonant", "nasal", "voiced", "retroflex"], metadata: {unicode: "U+0273", description: "Voiced retroflex nasal"}},
    {id: "ipa_n_palatal", label: "ɲ", category: "Nasals", tags: ["consonant", "nasal", "voiced", "palatal"], metadata: {unicode: "U+0272", description: "Voiced palatal nasal", examples: ["canyon (Spanish \u00f1)"]}},
    {id: "ipa_ng", label: "ŋ", category: "Nasals", tags: ["consonant", "nasal", "voiced", "velar"], metadata: {unicode: "U+014B", description: "Voiced velar nasal", examples: ["sing", "think"]}},
    {id: "ipa_N_small_cap", label: "ɴ", category: "Nasals", tags: ["consonant", "nasal", "voiced", "uvular"], metadata: {unicode: "U+0274", description: "Voiced uvular nasal"}},

    // ==================== CONSONANTS: TRILLS ====================
    {id: "ipa_B_small_cap", label: "ʙ", category: "Trills", tags: ["consonant", "trill", "voiced", "bilabial"], metadata: {unicode: "U+0299", description: "Voiced bilabial trill"}},
    {id: "ipa_r", label: "r", category: "Trills", tags: ["consonant", "trill", "voiced", "alveolar"], metadata: {unicode: "U+0072", description: "Voiced alveolar trill", examples: ["Spanish perro"]}},
    {id: "ipa_R_small_cap", label: "ʀ", category: "Trills", tags: ["consonant", "trill", "voiced", "uvular"], metadata: {unicode: "U+0280", description: "Voiced uvular trill", examples: ["French r (some dialects)"]}},

    // ==================== CONSONANTS: TAPS/FLAPS ====================
    {id: "ipa_fish_hook_r", label: "ɾ", category: "Taps", tags: ["consonant", "tap", "flap", "voiced", "alveolar"], metadata: {unicode: "U+027E", description: "Voiced alveolar tap", examples: ["American English butter"]}},
    {id: "ipa_r_retroflex_flap", label: "ɽ", category: "Taps", tags: ["consonant", "tap", "flap", "voiced", "retroflex"], metadata: {unicode: "U+027D", description: "Voiced retroflex flap"}},

    // ==================== CONSONANTS: FRICATIVES ====================
    {id: "ipa_phi", label: "ɸ", category: "Fricatives", tags: ["consonant", "fricative", "voiceless", "bilabial"], metadata: {unicode: "U+0278", description: "Voiceless bilabial fricative"}},
    {id: "ipa_beta", label: "β", category: "Fricatives", tags: ["consonant", "fricative", "voiced", "bilabial"], metadata: {unicode: "U+03B2", description: "Voiced bilabial fricative", examples: ["Spanish b between vowels"]}},
    {id: "ipa_f", label: "f", category: "Fricatives", tags: ["consonant", "fricative", "voiceless", "labiodental"], metadata: {unicode: "U+0066", description: "Voiceless labiodental fricative", examples: ["fan", "off"]}},
    {id: "ipa_v", label: "v", category: "Fricatives", tags: ["consonant", "fricative", "voiced", "labiodental"], metadata: {unicode: "U+0076", description: "Voiced labiodental fricative", examples: ["van", "of"]}},
    {id: "ipa_theta", label: "θ", category: "Fricatives", tags: ["consonant", "fricative", "voiceless", "dental"], metadata: {unicode: "U+03B8", description: "Voiceless dental fricative", examples: ["think", "path"]}},
    {id: "ipa_eth", label: "ð", category: "Fricatives", tags: ["consonant", "fricative", "voiced", "dental"], metadata: {unicode: "U+00F0", description: "Voiced dental fricative", examples: ["this", "bathe"]}},
    {id: "ipa_s", label: "s", category: "Fricatives", tags: ["consonant", "fricative", "voiceless", "alveolar"], metadata: {unicode: "U+0073", description: "Voiceless alveolar fricative", examples: ["see", "pass"]}},
    {id: "ipa_z", label: "z", category: "Fricatives", tags: ["consonant", "fricative", "voiced", "alveolar"], metadata: {unicode: "U+007A", description: "Voiced alveolar fricative", examples: ["zoo", "buzz"]}},
    {id: "ipa_esh", label: "ʃ", category: "Fricatives", tags: ["consonant", "fricative", "voiceless", "postalveolar"], metadata: {unicode: "U+0283", description: "Voiceless postalveolar fricative", examples: ["ship", "wish"]}},
    {id: "ipa_ezh", label: "ʒ", category: "Fricatives", tags: ["consonant", "fricative", "voiced", "postalveolar"], metadata: {unicode: "U+0292", description: "Voiced postalveolar fricative", examples: ["measure", "vision"]}},
    {id: "ipa_s_retroflex", label: "ʂ", category: "Fricatives", tags: ["consonant", "fricative", "voiceless", "retroflex"], metadata: {unicode: "U+0282", description: "Voiceless retroflex fricative"}},
    {id: "ipa_z_retroflex", label: "ʐ", category: "Fricatives", tags: ["consonant", "fricative", "voiced", "retroflex"], metadata: {unicode: "U+0290", description: "Voiced retroflex fricative"}},
    {id: "ipa_c_cedilla", label: "ç", category: "Fricatives", tags: ["consonant", "fricative", "voiceless", "palatal"], metadata: {unicode: "U+00E7", description: "Voiceless palatal fricative", examples: ["German ich"]}},
    {id: "ipa_j_curl", label: "ʝ", category: "Fricatives", tags: ["consonant", "fricative", "voiced", "palatal"], metadata: {unicode: "U+029D", description: "Voiced palatal fricative"}},
    {id: "ipa_x", label: "x", category: "Fricatives", tags: ["consonant", "fricative", "voiceless", "velar"], metadata: {unicode: "U+0078", description: "Voiceless velar fricative", examples: ["Scottish loch", "German Bach"]}},
    {id: "ipa_gamma", label: "ɣ", category: "Fricatives", tags: ["consonant", "fricative", "voiced", "velar"], metadata: {unicode: "U+0263", description: "Voiced velar fricative"}},
    {id: "ipa_chi", label: "χ", category: "Fricatives", tags: ["consonant", "fricative", "voiceless", "uvular"], metadata: {unicode: "U+03C7", description: "Voiceless uvular fricative"}},
    {id: "ipa_R_inverted", label: "ʁ", category: "Fricatives", tags: ["consonant", "fricative", "voiced", "uvular"], metadata: {unicode: "U+0281", description: "Voiced uvular fricative", examples: ["French r"]}},
    {id: "ipa_h_barred", label: "ħ", category: "Fricatives", tags: ["consonant", "fricative", "voiceless", "pharyngeal"], metadata: {unicode: "U+0127", description: "Voiceless pharyngeal fricative", examples: ["Arabic \u062d"]}},
    {id: "ipa_reversed_glottal_stop", label: "ʕ", category: "Fricatives", tags: ["consonant", "fricative", "voiced", "pharyngeal"], metadata: {unicode: "U+0295", description: "Voiced pharyngeal fricative", examples: ["Arabic \u0639"]}},
    {id: "ipa_h", label: "h", category: "Fricatives", tags: ["consonant", "fricative", "voiceless", "glottal"], metadata: {unicode: "U+0068", description: "Voiceless glottal fricative", examples: ["hat"]}},
    {id: "ipa_h_hooktop", label: "ɦ", category: "Fricatives", tags: ["consonant", "fricative", "voiced", "glottal"], metadata: {unicode: "U+0266", description: "Voiced glottal fricative"}},

    // ==================== CONSONANTS: LATERAL FRICATIVES ====================
    {id: "ipa_l_belt", label: "ɬ", category: "Lateral Fricatives", tags: ["consonant", "fricative", "lateral", "voiceless", "alveolar"], metadata: {unicode: "U+026C", description: "Voiceless alveolar lateral fricative", examples: ["Welsh ll"]}},
    {id: "ipa_lezh", label: "ɮ", category: "Lateral Fricatives", tags: ["consonant", "fricative", "lateral", "voiced", "alveolar"], metadata: {unicode: "U+026E", description: "Voiced alveolar lateral fricative"}},

    // ==================== CONSONANTS: APPROXIMANTS ====================
    {id: "ipa_v_turned", label: "ʋ", category: "Approximants", tags: ["consonant", "approximant", "voiced", "labiodental"], metadata: {unicode: "U+028B", description: "Voiced labiodental approximant"}},
    {id: "ipa_turned_r", label: "ɹ", category: "Approximants", tags: ["consonant", "approximant", "voiced", "alveolar"], metadata: {unicode: "U+0279", description: "Voiced alveolar approximant", examples: ["English r"]}},
    {id: "ipa_turned_r_retroflex", label: "ɻ", category: "Approximants", tags: ["consonant", "approximant", "voiced", "retroflex"], metadata: {unicode: "U+027B", description: "Voiced retroflex approximant"}},
    {id: "ipa_j", label: "j", category: "Approximants", tags: ["consonant", "approximant", "voiced", "palatal"], metadata: {unicode: "U+006A", description: "Voiced palatal approximant", examples: ["yes", "you"]}},
    {id: "ipa_turned_m_leg", label: "ɰ", category: "Approximants", tags: ["consonant", "approximant", "voiced", "velar"], metadata: {unicode: "U+0270", description: "Voiced velar approximant"}},

    // ==================== CONSONANTS: LATERAL APPROXIMANTS ====================
    {id: "ipa_l", label: "l", category: "Lateral Approximants", tags: ["consonant", "approximant", "lateral", "voiced", "alveolar"], metadata: {unicode: "U+006C", description: "Voiced alveolar lateral approximant", examples: ["let", "ball"]}},
    {id: "ipa_l_retroflex", label: "ɭ", category: "Lateral Approximants", tags: ["consonant", "approximant", "lateral", "voiced", "retroflex"], metadata: {unicode: "U+026D", description: "Voiced retroflex lateral approximant"}},
    {id: "ipa_turned_y", label: "ʎ", category: "Lateral Approximants", tags: ["consonant", "approximant", "lateral", "voiced", "palatal"], metadata: {unicode: "U+028E", description: "Voiced palatal lateral approximant", examples: ["Italian gl"]}},
    {id: "ipa_L_small_cap", label: "ʟ", category: "Lateral Approximants", tags: ["consonant", "approximant", "lateral", "voiced", "velar"], metadata: {unicode: "U+029F", description: "Voiced velar lateral approximant"}},

    // ==================== CONSONANTS: OTHER ====================
    {id: "ipa_w", label: "w", category: "Other Consonants", tags: ["consonant", "approximant", "voiced", "labiovelar"], metadata: {unicode: "U+0077", description: "Voiced labio-velar approximant", examples: ["wet", "twin"]}},
    {id: "ipa_turned_w", label: "ʍ", category: "Other Consonants", tags: ["consonant", "fricative", "voiceless", "labiovelar"], metadata: {unicode: "U+028D", description: "Voiceless labio-velar fricative", examples: ["which (some dialects)"]}},
    {id: "ipa_turned_h", label: "ɥ", category: "Other Consonants", tags: ["consonant", "approximant", "voiced", "labiopalatal"], metadata: {unicode: "U+0265", description: "Voiced labio-palatal approximant", examples: ["French huit"]}},
    {id: "ipa_h_hook", label: "ɧ", category: "Other Consonants", tags: ["consonant", "fricative", "voiceless", "postalveolar-velar"], metadata: {unicode: "U+0267", description: "Voiceless postalveolar-velar fricative", examples: ["Swedish sj"]}},

    // ==================== CONSONANTS: IMPLOSIVES ====================
    {id: "ipa_b_hooktop", label: "ɓ", category: "Implosives", tags: ["consonant", "implosive", "voiced", "bilabial"], metadata: {unicode: "U+0253", description: "Voiced bilabial implosive"}},
    {id: "ipa_d_hooktop", label: "ɗ", category: "Implosives", tags: ["consonant", "implosive", "voiced", "alveolar"], metadata: {unicode: "U+0257", description: "Voiced alveolar implosive"}},
    {id: "ipa_g_hooktop", label: "ɠ", category: "Implosives", tags: ["consonant", "implosive", "voiced", "velar"], metadata: {unicode: "U+0260", description: "Voiced velar implosive"}},
    {id: "ipa_G_hooktop", label: "ʛ", category: "Implosives", tags: ["consonant", "implosive", "voiced", "uvular"], metadata: {unicode: "U+029B", description: "Voiced uvular implosive"}},
    {id: "ipa_barred_dotless_j_hooktop", label: "ʄ", category: "Implosives", tags: ["consonant", "implosive", "voiced", "palatal"], metadata: {unicode: "U+0284", description: "Voiced palatal implosive"}},

    // ==================== CONSONANTS: CLICKS ====================
    {id: "ipa_click_bilabial", label: "ʘ", category: "Clicks", tags: ["consonant", "click", "bilabial"], metadata: {unicode: "U+0298", description: "Bilabial click"}},
    {id: "ipa_click_dental", label: "ǀ", category: "Clicks", tags: ["consonant", "click", "dental"], metadata: {unicode: "U+01C0", description: "Dental click", examples: ["tsk-tsk"]}},
    {id: "ipa_click_alveolar", label: "ǃ", category: "Clicks", tags: ["consonant", "click", "alveolar"], metadata: {unicode: "U+01C3", description: "Alveolar click"}},
    {id: "ipa_click_palatoalveolar", label: "ǂ", category: "Clicks", tags: ["consonant", "click", "palatoalveolar"], metadata: {unicode: "U+01C2", description: "Palatoalveolar click"}},
    {id: "ipa_click_lateral", label: "ǁ", category: "Clicks", tags: ["consonant", "click", "lateral"], metadata: {unicode: "U+01C1", description: "Alveolar lateral click", examples: ["giddyup to horse"]}},

    // ==================== VOWELS: CLOSE ====================
    {id: "ipa_i", label: "i", category: "Close Vowels", tags: ["vowel", "close", "front", "unrounded"], metadata: {unicode: "U+0069", description: "Close front unrounded vowel", examples: ["see", "machine"]}},
    {id: "ipa_y", label: "y", category: "Close Vowels", tags: ["vowel", "close", "front", "rounded"], metadata: {unicode: "U+0079", description: "Close front rounded vowel", examples: ["French tu", "German \u00fc"]}},
    {id: "ipa_i_bar", label: "ɨ", category: "Close Vowels", tags: ["vowel", "close", "central", "unrounded"], metadata: {unicode: "U+0268", description: "Close central unrounded vowel"}},
    {id: "ipa_u_bar", label: "ʉ", category: "Close Vowels", tags: ["vowel", "close", "central", "rounded"], metadata: {unicode: "U+0289", description: "Close central rounded vowel"}},
    {id: "ipa_turned_m", label: "ɯ", category: "Close Vowels", tags: ["vowel", "close", "back", "unrounded"], metadata: {unicode: "U+026F", description: "Close back unrounded vowel"}},
    {id: "ipa_u", label: "u", category: "Close Vowels", tags: ["vowel", "close", "back", "rounded"], metadata: {unicode: "U+0075", description: "Close back rounded vowel", examples: ["boot", "food"]}},

    // ==================== VOWELS: NEAR-CLOSE ====================
    {id: "ipa_small_cap_i", label: "ɪ", category: "Near-Close Vowels", tags: ["vowel", "near-close", "front", "unrounded"], metadata: {unicode: "U+026A", description: "Near-close front unrounded vowel", examples: ["bit", "sit"]}},
    {id: "ipa_small_cap_y", label: "ʏ", category: "Near-Close Vowels", tags: ["vowel", "near-close", "front", "rounded"], metadata: {unicode: "U+028F", description: "Near-close front rounded vowel", examples: ["German f\u00fcnf"]}},
    {id: "ipa_upsilon", label: "ʊ", category: "Near-Close Vowels", tags: ["vowel", "near-close", "back", "rounded"], metadata: {unicode: "U+028A", description: "Near-close back rounded vowel", examples: ["put", "foot"]}},

    // ==================== VOWELS: CLOSE-MID ====================
    {id: "ipa_e", label: "e", category: "Close-Mid Vowels", tags: ["vowel", "close-mid", "front", "unrounded"], metadata: {unicode: "U+0065", description: "Close-mid front unrounded vowel", examples: ["Spanish mesa"]}},
    {id: "ipa_o_slash", label: "ø", category: "Close-Mid Vowels", tags: ["vowel", "close-mid", "front", "rounded"], metadata: {unicode: "U+00F8", description: "Close-mid front rounded vowel", examples: ["French peu", "German sch\u00f6n"]}},
    {id: "ipa_reversed_e", label: "ɘ", category: "Close-Mid Vowels", tags: ["vowel", "close-mid", "central", "unrounded"], metadata: {unicode: "U+0258", description: "Close-mid central unrounded vowel"}},
    {id: "ipa_barred_o", label: "ɵ", category: "Close-Mid Vowels", tags: ["vowel", "close-mid", "central", "rounded"], metadata: {unicode: "U+0275", description: "Close-mid central rounded vowel"}},
    {id: "ipa_rams_horn", label: "ɤ", category: "Close-Mid Vowels", tags: ["vowel", "close-mid", "back", "unrounded"], metadata: {unicode: "U+0264", description: "Close-mid back unrounded vowel"}},
    {id: "ipa_o", label: "o", category: "Close-Mid Vowels", tags: ["vowel", "close-mid", "back", "rounded"], metadata: {unicode: "U+006F", description: "Close-mid back rounded vowel", examples: ["Spanish no"]}},

    // ==================== VOWELS: MID ====================
    {id: "ipa_schwa", label: "ə", category: "Mid Vowels", tags: ["vowel", "mid", "central", "unrounded", "schwa"], metadata: {unicode: "U+0259", description: "Mid central vowel (schwa)", examples: ["about", "sofa"]}},

    // ==================== VOWELS: OPEN-MID ====================
    {id: "ipa_epsilon", label: "ɛ", category: "Open-Mid Vowels", tags: ["vowel", "open-mid", "front", "unrounded"], metadata: {unicode: "U+025B", description: "Open-mid front unrounded vowel", examples: ["bed", "dress"]}},
    {id: "ipa_oe_ligature", label: "œ", category: "Open-Mid Vowels", tags: ["vowel", "open-mid", "front", "rounded"], metadata: {unicode: "U+0153", description: "Open-mid front rounded vowel", examples: ["French peur"]}},
    {id: "ipa_reversed_epsilon", label: "ɜ", category: "Open-Mid Vowels", tags: ["vowel", "open-mid", "central", "unrounded"], metadata: {unicode: "U+025C", description: "Open-mid central unrounded vowel", examples: ["British English bird"]}},
    {id: "ipa_closed_reversed_epsilon", label: "ɞ", category: "Open-Mid Vowels", tags: ["vowel", "open-mid", "central", "rounded"], metadata: {unicode: "U+025E", description: "Open-mid central rounded vowel"}},
    {id: "ipa_turned_v", label: "ʌ", category: "Open-Mid Vowels", tags: ["vowel", "open-mid", "back", "unrounded"], metadata: {unicode: "U+028C", description: "Open-mid back unrounded vowel", examples: ["strut", "cup"]}},
    {id: "ipa_open_o", label: "ɔ", category: "Open-Mid Vowels", tags: ["vowel", "open-mid", "back", "rounded"], metadata: {unicode: "U+0254", description: "Open-mid back rounded vowel", examples: ["thought", "law"]}},

    // ==================== VOWELS: NEAR-OPEN ====================
    {id: "ipa_ae_ligature", label: "æ", category: "Near-Open Vowels", tags: ["vowel", "near-open", "front", "unrounded"], metadata: {unicode: "U+00E6", description: "Near-open front unrounded vowel", examples: ["trap", "cat"]}},
    {id: "ipa_turned_a", label: "ɐ", category: "Near-Open Vowels", tags: ["vowel", "near-open", "central"], metadata: {unicode: "U+0250", description: "Near-open central vowel"}},

    // ==================== VOWELS: OPEN ====================
    {id: "ipa_a", label: "a", category: "Open Vowels", tags: ["vowel", "open", "front", "unrounded"], metadata: {unicode: "U+0061", description: "Open front unrounded vowel", examples: ["Spanish padre"]}},
    {id: "ipa_OE_ligature", label: "ɶ", category: "Open Vowels", tags: ["vowel", "open", "front", "rounded"], metadata: {unicode: "U+0276", description: "Open front rounded vowel"}},
    {id: "ipa_script_a", label: "ɑ", category: "Open Vowels", tags: ["vowel", "open", "back", "unrounded"], metadata: {unicode: "U+0251", description: "Open back unrounded vowel", examples: ["father", "palm"]}},
    {id: "ipa_turned_script_a", label: "ɒ", category: "Open Vowels", tags: ["vowel", "open", "back", "rounded"], metadata: {unicode: "U+0252", description: "Open back rounded vowel", examples: ["British English lot"]}},

    // ==================== SUPRASEGMENTALS ====================
    {id: "ipa_primary_stress", label: "ˈ", category: "Suprasegmentals", tags: ["suprasegmental", "stress", "primary"], metadata: {unicode: "U+02C8", description: "Primary stress mark"}},
    {id: "ipa_secondary_stress", label: "ˌ", category: "Suprasegmentals", tags: ["suprasegmental", "stress", "secondary"], metadata: {unicode: "U+02CC", description: "Secondary stress mark"}},
    {id: "ipa_long", label: "ː", category: "Suprasegmentals", tags: ["suprasegmental", "length", "long"], metadata: {unicode: "U+02D0", description: "Long vowel/consonant"}},
    {id: "ipa_half_long", label: "ˑ", category: "Suprasegmentals", tags: ["suprasegmental", "length", "half-long"], metadata: {unicode: "U+02D1", description: "Half-long"}},
    {id: "ipa_extra_short", label: "̆", category: "Suprasegmentals", tags: ["suprasegmental", "length", "extra-short", "diacritic"], metadata: {unicode: "U+0306", description: "Extra-short (combining breve)"}},
    {id: "ipa_syllable_break", label: ".", category: "Suprasegmentals", tags: ["suprasegmental", "boundary", "syllable"], metadata: {unicode: "U+002E", description: "Syllable break"}},
    {id: "ipa_minor_break", label: "|", category: "Suprasegmentals", tags: ["suprasegmental", "boundary", "foot", "minor"], metadata: {unicode: "U+007C", description: "Minor (foot) group"}},
    {id: "ipa_major_break", label: "‖", category: "Suprasegmentals", tags: ["suprasegmental", "boundary", "intonation", "major"], metadata: {unicode: "U+2016", description: "Major (intonation) group"}},
    {id: "ipa_linking", label: "‿", category: "Suprasegmentals", tags: ["suprasegmental", "linking"], metadata: {unicode: "U+203F", description: "Linking (absence of a break)"}},

    // ==================== TONES & ACCENTS ====================
    {id: "ipa_tone_extra_high", label: "˥", category: "Tones", tags: ["tone", "level", "extra-high"], metadata: {unicode: "U+02E5", description: "Extra-high tone"}},
    {id: "ipa_tone_high", label: "˦", category: "Tones", tags: ["tone", "level", "high"], metadata: {unicode: "U+02E6", description: "High tone"}},
    {id: "ipa_tone_mid", label: "˧", category: "Tones", tags: ["tone", "level", "mid"], metadata: {unicode: "U+02E7", description: "Mid tone"}},
    {id: "ipa_tone_low", label: "˨", category: "Tones", tags: ["tone", "level", "low"], metadata: {unicode: "U+02E8", description: "Low tone"}},
    {id: "ipa_tone_extra_low", label: "˩", category: "Tones", tags: ["tone", "level", "extra-low"], metadata: {unicode: "U+02E9", description: "Extra-low tone"}},
    {id: "ipa_downstep", label: "ꜜ", category: "Tones", tags: ["tone", "downstep"], metadata: {unicode: "U+A71C", description: "Downstep"}},
    {id: "ipa_upstep", label: "ꜛ", category: "Tones", tags: ["tone", "upstep"], metadata: {unicode: "U+A71B", description: "Upstep"}},
    {id: "ipa_global_rise", label: "↗", category: "Tones", tags: ["tone", "contour", "rising", "global"], metadata: {unicode: "U+2197", description: "Global rise"}},
    {id: "ipa_global_fall", label: "↘", category: "Tones", tags: ["tone", "contour", "falling", "global"], metadata: {unicode: "U+2198", description: "Global fall"}},

    // ==================== DIACRITICS ====================
    {id: "ipa_voiceless", label: "̥", category: "Diacritics", tags: ["diacritic", "voicing", "voiceless"], metadata: {unicode: "U+0325", description: "Voiceless (combining ring below)"}},
    {id: "ipa_voiced", label: "̬", category: "Diacritics", tags: ["diacritic", "voicing", "voiced"], metadata: {unicode: "U+032C", description: "Voiced (combining caron below)"}},
    {id: "ipa_aspirated", label: "ʰ", category: "Diacritics", tags: ["diacritic", "aspiration"], metadata: {unicode: "U+02B0", description: "Aspirated"}},
    {id: "ipa_more_rounded", label: "̹", category: "Diacritics", tags: ["diacritic", "lip", "rounded", "more"], metadata: {unicode: "U+0339", description: "More rounded"}},
    {id: "ipa_less_rounded", label: "̜", category: "Diacritics", tags: ["diacritic", "lip", "rounded", "less"], metadata: {unicode: "U+031C", description: "Less rounded"}},
    {id: "ipa_advanced", label: "̟", category: "Diacritics", tags: ["diacritic", "tongue", "advanced"], metadata: {unicode: "U+031F", description: "Advanced"}},
    {id: "ipa_retracted", label: "̠", category: "Diacritics", tags: ["diacritic", "tongue", "retracted"], metadata: {unicode: "U+0320", description: "Retracted"}},
    {id: "ipa_centralized", label: "̈", category: "Diacritics", tags: ["diacritic", "tongue", "centralized"], metadata: {unicode: "U+0308", description: "Centralized"}},
    {id: "ipa_mid_centralized", label: "̽", category: "Diacritics", tags: ["diacritic", "tongue", "mid-centralized"], metadata: {unicode: "U+033D", description: "Mid-centralized"}},
    {id: "ipa_syllabic", label: "̩", category: "Diacritics", tags: ["diacritic", "syllabic"], metadata: {unicode: "U+0329", description: "Syllabic"}},
    {id: "ipa_non_syllabic", label: "̯", category: "Diacritics", tags: ["diacritic", "non-syllabic"], metadata: {unicode: "U+032F", description: "Non-syllabic"}},
    {id: "ipa_rhoticity", label: "˞", category: "Diacritics", tags: ["diacritic", "rhoticity", "r-colored"], metadata: {unicode: "U+02DE", description: "Rhoticity"}},
    {id: "ipa_breathy_voiced", label: "̤", category: "Diacritics", tags: ["diacritic", "phonation", "breathy"], metadata: {unicode: "U+0324", description: "Breathy voiced"}},
    {id: "ipa_creaky_voiced", label: "̰", category: "Diacritics", tags: ["diacritic", "phonation", "creaky"], metadata: {unicode: "U+0330", description: "Creaky voiced"}},
    {id: "ipa_linguolabial", label: "̼", category: "Diacritics", tags: ["diacritic", "articulation", "linguolabial"], metadata: {unicode: "U+033C", description: "Linguolabial"}},
    {id: "ipa_labialized", label: "ʷ", category: "Diacritics", tags: ["diacritic", "secondary", "labialized"], metadata: {unicode: "U+02B7", description: "Labialized"}},
    {id: "ipa_palatalized", label: "ʲ", category: "Diacritics", tags: ["diacritic", "secondary", "palatalized"], metadata: {unicode: "U+02B2", description: "Palatalized"}},
    {id: "ipa_velarized", label: "ˠ", category: "Diacritics", tags: ["diacritic", "secondary", "velarized"], metadata: {unicode: "U+02E0", description: "Velarized"}},
    {id: "ipa_pharyngealized", label: "ˤ", category: "Diacritics", tags: ["diacritic", "secondary", "pharyngealized"], metadata: {unicode: "U+02E4", description: "Pharyngealized"}},
    {id: "ipa_velarized_pharyngealized", label: "̴", category: "Diacritics", tags: ["diacritic", "secondary", "velarized", "pharyngealized"], metadata: {unicode: "U+0334", description: "Velarized or pharyngealized (superimposed tilde)"}},
    {id: "ipa_raised", label: "̝", category: "Diacritics", tags: ["diacritic", "tongue", "raised"], metadata: {unicode: "U+031D", description: "Raised"}},
    {id: "ipa_lowered", label: "̞", category: "Diacritics", tags: ["diacritic", "tongue", "lowered"], metadata: {unicode: "U+031E", description: "Lowered"}},
    {id: "ipa_advanced_tongue_root", label: "̘", category: "Diacritics", tags: ["diacritic", "tongue", "atr", "advanced-tongue-root"], metadata: {unicode: "U+0318", description: "Advanced tongue root"}},
    {id: "ipa_retracted_tongue_root", label: "̙", category: "Diacritics", tags: ["diacritic", "tongue", "rtr", "retracted-tongue-root"], metadata: {unicode: "U+0319", description: "Retracted tongue root"}},
    {id: "ipa_dental", label: "̪", category: "Diacritics", tags: ["diacritic", "articulation", "dental"], metadata: {unicode: "U+032A", description: "Dental"}},
    {id: "ipa_apical", label: "̺", category: "Diacritics", tags: ["diacritic", "articulation", "apical"], metadata: {unicode: "U+033A", description: "Apical"}},
    {id: "ipa_laminal", label: "̻", category: "Diacritics", tags: ["diacritic", "articulation", "laminal"], metadata: {unicode: "U+033B", description: "Laminal"}},
    {id: "ipa_nasalized", label: "̃", category: "Diacritics", tags: ["diacritic", "nasalized"], metadata: {unicode: "U+0303", description: "Nasalized"}},
    {id: "ipa_nasal_release", label: "ⁿ", category: "Diacritics", tags: ["diacritic", "release", "nasal"], metadata: {unicode: "U+207F", description: "Nasal release"}},
    {id: "ipa_lateral_release", label: "ˡ", category: "Diacritics", tags: ["diacritic", "release", "lateral"], metadata: {unicode: "U+02E1", description: "Lateral release"}},
    {id: "ipa_no_audible_release", label: "̚", category: "Diacritics", tags: ["diacritic", "release", "unreleased"], metadata: {unicode: "U+031A", description: "No audible release"}},

    // ==================== AFFRICATES (common combinations) ====================
    {id: "ipa_ts", label: "t͡s", category: "Affricates", tags: ["consonant", "affricate", "voiceless", "alveolar"], metadata: {description: "Voiceless alveolar affricate", examples: ["cats", "German Zeit"]}},
    {id: "ipa_dz", label: "d͡z", category: "Affricates", tags: ["consonant", "affricate", "voiced", "alveolar"], metadata: {description: "Voiced alveolar affricate"}},
    {id: "ipa_tesh", label: "t͡ʃ", category: "Affricates", tags: ["consonant", "affricate", "voiceless", "postalveolar"], metadata: {description: "Voiceless postalveolar affricate", examples: ["church", "watch"]}},
    {id: "ipa_dezh", label: "d͡ʒ", category: "Affricates", tags: ["consonant", "affricate", "voiced", "postalveolar"], metadata: {description: "Voiced postalveolar affricate", examples: ["judge", "bridge"]}},
    {id: "ipa_ts_retroflex", label: "ʈ͡ʂ", category: "Affricates", tags: ["consonant", "affricate", "voiceless", "retroflex"], metadata: {description: "Voiceless retroflex affricate"}},
    {id: "ipa_dz_retroflex", label: "ɖ͡ʐ", category: "Affricates", tags: ["consonant", "affricate", "voiced", "retroflex"], metadata: {description: "Voiced retroflex affricate"}},
    {id: "ipa_tc_palatal", label: "t͡ɕ", category: "Affricates", tags: ["consonant", "affricate", "voiceless", "alveolo-palatal"], metadata: {description: "Voiceless alveolo-palatal affricate", examples: ["Mandarin j"]}},
    {id: "ipa_dz_palatal", label: "d͡ʑ", category: "Affricates", tags: ["consonant", "affricate", "voiced", "alveolo-palatal"], metadata: {description: "Voiced alveolo-palatal affricate"}},
    {id: "ipa_tl", label: "t͡ɬ", category: "Affricates", tags: ["consonant", "affricate", "voiceless", "alveolar", "lateral"], metadata: {description: "Voiceless alveolar lateral affricate", examples: ["Nahuatl tl"]}},
    {id: "ipa_dl", label: "d͡ɮ", category: "Affricates", tags: ["consonant", "affricate", "voiced", "alveolar", "lateral"], metadata: {description: "Voiced alveolar lateral affricate"}},

    // ==================== ADDITIONAL SYMBOLS ====================
    {id: "ipa_tie_bar_above", label: "͡", category: "Other Symbols", tags: ["tie", "ligature", "combining"], metadata: {unicode: "U+0361", description: "Tie bar (above) for affricates/coarticulation"}},
    {id: "ipa_tie_bar_below", label: "͜", category: "Other Symbols", tags: ["tie", "ligature", "combining"], metadata: {unicode: "U+035C", description: "Tie bar (below) for affricates/coarticulation"}},
    {id: "ipa_alveolo_palatal_fricative_vl", label: "ɕ", category: "Other Symbols", tags: ["consonant", "fricative", "voiceless", "alveolo-palatal"], metadata: {unicode: "U+0255", description: "Voiceless alveolo-palatal fricative", examples: ["Mandarin x"]}},
    {id: "ipa_alveolo_palatal_fricative_vd", label: "ʑ", category: "Other Symbols", tags: ["consonant", "fricative", "voiced", "alveolo-palatal"], metadata: {unicode: "U+0291", description: "Voiced alveolo-palatal fricative"}},
    {id: "ipa_epiglottal_plosive", label: "ʡ", category: "Other Symbols", tags: ["consonant", "plosive", "epiglottal"], metadata: {unicode: "U+02A1", description: "Epiglottal plosive"}},
    {id: "ipa_epiglottal_fricative_vl", label: "ʜ", category: "Other Symbols", tags: ["consonant", "fricative", "voiceless", "epiglottal"], metadata: {unicode: "U+029C", description: "Voiceless epiglottal fricative"}},
    {id: "ipa_epiglottal_fricative_vd", label: "ʢ", category: "Other Symbols", tags: ["consonant", "fricative", "voiced", "epiglottal"], metadata: {unicode: "U+02A2", description: "Voiced epiglottal fricative"}},
    {id: "ipa_labiodental_flap", label: "ⱱ", category: "Other Symbols", tags: ["consonant", "tap", "flap", "labiodental"], metadata: {unicode: "U+2C71", description: "Labiodental flap"}},

    // ==================== LATIN / ENGLISH ALPHABET ====================
    // Lowercase a–z
    {id: "latin_a", label: "a", category: "Latin", tags: ["latin", "lowercase", "english"], metadata: {unicode: "U+0061", description: "Latin small letter a"}},
    {id: "latin_b", label: "b", category: "Latin", tags: ["latin", "lowercase", "english"], metadata: {unicode: "U+0062", description: "Latin small letter b"}},
    {id: "latin_c", label: "c", category: "Latin", tags: ["latin", "lowercase", "english"], metadata: {unicode: "U+0063", description: "Latin small letter c"}},
    {id: "latin_d", label: "d", category: "Latin", tags: ["latin", "lowercase", "english"], metadata: {unicode: "U+0064", description: "Latin small letter d"}},
    {id: "latin_e", label: "e", category: "Latin", tags: ["latin", "lowercase", "english"], metadata: {unicode: "U+0065", description: "Latin small letter e"}},
    {id: "latin_f", label: "f", category: "Latin", tags: ["latin", "lowercase", "english"], metadata: {unicode: "U+0066", description: "Latin small letter f"}},
    {id: "latin_g", label: "g", category: "Latin", tags: ["latin", "lowercase", "english"], metadata: {unicode: "U+0067", description: "Latin small letter g"}},
    {id: "latin_h", label: "h", category: "Latin", tags: ["latin", "lowercase", "english"], metadata: {unicode: "U+0068", description: "Latin small letter h"}},
    {id: "latin_i", label: "i", category: "Latin", tags: ["latin", "lowercase", "english"], metadata: {unicode: "U+0069", description: "Latin small letter i"}},
    {id: "latin_j", label: "j", category: "Latin", tags: ["latin", "lowercase", "english"], metadata: {unicode: "U+006A", description: "Latin small letter j"}},
    {id: "latin_k", label: "k", category: "Latin", tags: ["latin", "lowercase", "english"], metadata: {unicode: "U+006B", description: "Latin small letter k"}},
    {id: "latin_l", label: "l", category: "Latin", tags: ["latin", "lowercase", "english"], metadata: {unicode: "U+006C", description: "Latin small letter l"}},
    {id: "latin_m", label: "m", category: "Latin", tags: ["latin", "lowercase", "english"], metadata: {unicode: "U+006D", description: "Latin small letter m"}},
    {id: "latin_n", label: "n", category: "Latin", tags: ["latin", "lowercase", "english"], metadata: {unicode: "U+006E", description: "Latin small letter n"}},
    {id: "latin_o", label: "o", category: "Latin", tags: ["latin", "lowercase", "english"], metadata: {unicode: "U+006F", description: "Latin small letter o"}},
    {id: "latin_p", label: "p", category: "Latin", tags: ["latin", "lowercase", "english"], metadata: {unicode: "U+0070", description: "Latin small letter p"}},
    {id: "latin_q", label: "q", category: "Latin", tags: ["latin", "lowercase", "english"], metadata: {unicode: "U+0071", description: "Latin small letter q"}},
    {id: "latin_r", label: "r", category: "Latin", tags: ["latin", "lowercase", "english"], metadata: {unicode: "U+0072", description: "Latin small letter r"}},
    {id: "latin_s", label: "s", category: "Latin", tags: ["latin", "lowercase", "english"], metadata: {unicode: "U+0073", description: "Latin small letter s"}},
    {id: "latin_t", label: "t", category: "Latin", tags: ["latin", "lowercase", "english"], metadata: {unicode: "U+0074", description: "Latin small letter t"}},
    {id: "latin_u", label: "u", category: "Latin", tags: ["latin", "lowercase", "english"], metadata: {unicode: "U+0075", description: "Latin small letter u"}},
    {id: "latin_v", label: "v", category: "Latin", tags: ["latin", "lowercase", "english"], metadata: {unicode: "U+0076", description: "Latin small letter v"}},
    {id: "latin_w", label: "w", category: "Latin", tags: ["latin", "lowercase", "english"], metadata: {unicode: "U+0077", description: "Latin small letter w"}},
    {id: "latin_x", label: "x", category: "Latin", tags: ["latin", "lowercase", "english"], metadata: {unicode: "U+0078", description: "Latin small letter x"}},
    {id: "latin_y", label: "y", category: "Latin", tags: ["latin", "lowercase", "english"], metadata: {unicode: "U+0079", description: "Latin small letter y"}},
    {id: "latin_z", label: "z", category: "Latin", tags: ["latin", "lowercase", "english"], metadata: {unicode: "U+007A", description: "Latin small letter z"}},
    // Uppercase A–Z
    {id: "latin_A", label: "A", category: "Latin", tags: ["latin", "uppercase", "english"], metadata: {unicode: "U+0041", description: "Latin capital letter A"}},
    {id: "latin_B", label: "B", category: "Latin", tags: ["latin", "uppercase", "english"], metadata: {unicode: "U+0042", description: "Latin capital letter B"}},
    {id: "latin_C", label: "C", category: "Latin", tags: ["latin", "uppercase", "english"], metadata: {unicode: "U+0043", description: "Latin capital letter C"}},
    {id: "latin_D", label: "D", category: "Latin", tags: ["latin", "uppercase", "english"], metadata: {unicode: "U+0044", description: "Latin capital letter D"}},
    {id: "latin_E", label: "E", category: "Latin", tags: ["latin", "uppercase", "english"], metadata: {unicode: "U+0045", description: "Latin capital letter E"}},
    {id: "latin_F", label: "F", category: "Latin", tags: ["latin", "uppercase", "english"], metadata: {unicode: "U+0046", description: "Latin capital letter F"}},
    {id: "latin_G", label: "G", category: "Latin", tags: ["latin", "uppercase", "english"], metadata: {unicode: "U+0047", description: "Latin capital letter G"}},
    {id: "latin_H", label: "H", category: "Latin", tags: ["latin", "uppercase", "english"], metadata: {unicode: "U+0048", description: "Latin capital letter H"}},
    {id: "latin_I", label: "I", category: "Latin", tags: ["latin", "uppercase", "english"], metadata: {unicode: "U+0049", description: "Latin capital letter I"}},
    {id: "latin_J", label: "J", category: "Latin", tags: ["latin", "uppercase", "english"], metadata: {unicode: "U+004A", description: "Latin capital letter J"}},
    {id: "latin_K", label: "K", category: "Latin", tags: ["latin", "uppercase", "english"], metadata: {unicode: "U+004B", description: "Latin capital letter K"}},
    {id: "latin_L", label: "L", category: "Latin", tags: ["latin", "uppercase", "english"], metadata: {unicode: "U+004C", description: "Latin capital letter L"}},
    {id: "latin_M", label: "M", category: "Latin", tags: ["latin", "uppercase", "english"], metadata: {unicode: "U+004D", description: "Latin capital letter M"}},
    {id: "latin_N", label: "N", category: "Latin", tags: ["latin", "uppercase", "english"], metadata: {unicode: "U+004E", description: "Latin capital letter N"}},
    {id: "latin_O", label: "O", category: "Latin", tags: ["latin", "uppercase", "english"], metadata: {unicode: "U+004F", description: "Latin capital letter O"}},
    {id: "latin_P", label: "P", category: "Latin", tags: ["latin", "uppercase", "english"], metadata: {unicode: "U+0050", description: "Latin capital letter P"}},
    {id: "latin_Q", label: "Q", category: "Latin", tags: ["latin", "uppercase", "english"], metadata: {unicode: "U+0051", description: "Latin capital letter Q"}},
    {id: "latin_R", label: "R", category: "Latin", tags: ["latin", "uppercase", "english"], metadata: {unicode: "U+0052", description: "Latin capital letter R"}},
    {id: "latin_S", label: "S", category: "Latin", tags: ["latin", "uppercase", "english"], metadata: {unicode: "U+0053", description: "Latin capital letter S"}},
    {id: "latin_T", label: "T", category: "Latin", tags: ["latin", "uppercase", "english"], metadata: {unicode: "U+0054", description: "Latin capital letter T"}},
    {id: "latin_U", label: "U", category: "Latin", tags: ["latin", "uppercase", "english"], metadata: {unicode: "U+0055", description: "Latin capital letter U"}},
    {id: "latin_V", label: "V", category: "Latin", tags: ["latin", "uppercase", "english"], metadata: {unicode: "U+0056", description: "Latin capital letter V"}},
    {id: "latin_W", label: "W", category: "Latin", tags: ["latin", "uppercase", "english"], metadata: {unicode: "U+0057", description: "Latin capital letter W"}},
    {id: "latin_X", label: "X", category: "Latin", tags: ["latin", "uppercase", "english"], metadata: {unicode: "U+0058", description: "Latin capital letter X"}},
    {id: "latin_Y", label: "Y", category: "Latin", tags: ["latin", "uppercase", "english"], metadata: {unicode: "U+0059", description: "Latin capital letter Y"}},
    {id: "latin_Z", label: "Z", category: "Latin", tags: ["latin", "uppercase", "english"], metadata: {unicode: "U+005A", description: "Latin capital letter Z"}},
];

/**
 * Commonly used subset of IPA characters for quick access.
 */
export const IPA_COMMON: KeyboardCharacter[] = IPA_CHARACTERS.filter(c =>
    [
        "ipa_p", "ipa_b", "ipa_t", "ipa_d", "ipa_k", "ipa_g", "ipa_glottal_stop",
        "ipa_m", "ipa_n", "ipa_ng",
        "ipa_f", "ipa_v", "ipa_theta", "ipa_eth", "ipa_s", "ipa_z", "ipa_esh", "ipa_ezh", "ipa_h",
        "ipa_l", "ipa_turned_r", "ipa_j", "ipa_w",
        "ipa_i", "ipa_small_cap_i", "ipa_e", "ipa_epsilon", "ipa_ae_ligature",
        "ipa_script_a", "ipa_open_o", "ipa_o", "ipa_upsilon", "ipa_u", "ipa_schwa",
        "ipa_turned_v", "ipa_fish_hook_r",
        "ipa_primary_stress", "ipa_secondary_stress", "ipa_long",
    ].includes(c.id)
);

export default IPA_CHARACTERS;
