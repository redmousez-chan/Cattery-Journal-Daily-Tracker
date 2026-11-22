import React, { useId } from 'react';
import { CAT_COATS } from '../data/dimensions';
import type { CatCoat, CatStage } from '../types/journal';

export type CatAnimState =
  | 'idle'
  | 'eating'
  | 'happy'
  | 'hungry'
  | 'sleeping'
  | 'scratching'
  | 'grooming'
  | 'walking'
  | 'playing';

interface CatSvgProps {
  coat: CatCoat;
  stage?: CatStage;
  animState?: CatAnimState;
  chubby?: boolean;
  /** Continuous plumpness (-0.5 thin .. 0 normal .. 1.5 very plump) */
  plumpness?: number;
  thin?: boolean;
  locked?: boolean;
  /** Unique seed (e.g. cat.id) so every cat gets a distinct color tint, fur markings, face, tail, ears & accessory */
  variantSeed?: string;
  size?: number;
  className?: string;
}

type MarkingStyle =
  | 'classic'
  | 'tabby_stripes'
  | 'spotted'
  | 'bicolor_mask'
  | 'patchwork'
  | 'heart_cheek'
  | 'socks_bib'
  | 'pointed'
  | 'cow_spots'
  | 'harlequin'
  | 'tortie_marbled';

type AccessoryStyle =
  | 'bell'
  | 'bowtie'
  | 'flower'
  | 'star'
  | 'bandana'
  | 'scarf'
  | 'ribbon'
  | 'leaf';

type EarStyle = 'perky' | 'tufted' | 'folded' | 'wide_round';
type EyeStyle = 'round_sparkle' | 'almond_cool' | 'sleepy_gentle' | 'wide_kitten' | 'starry';
type FaceDetail =
  | 'none'
  | 'freckles'
  | 'eyebrow_dots'
  | 'beauty_mark'
  | 'forehead_diamond'
  | 'nose_bridge';
type HairStyle = 'classic_tuft' | 'curly_swirl' | 'spiky_bangs' | 'fluffy_mane';
type TailStyle = 'curved_plush' | 'fluffy_squirrel' | 'long_striped' | 'bobtail';
type MouthStyle = 'classic_w' | 'tiny_smile' | 'cat_fang';

interface CatVariantSpec {
  baseHex: string;
  shadeHex: string;
  patchHex: string;
  patch2Hex: string;
  bellyHex: string;
  innerEarHex: string;
  noseHex: string;
  eyeLeftHex: string;
  eyeRightHex: string;
  collarHex: string;
  marking: MarkingStyle;
  accessory: AccessoryStyle;
  earStyle: EarStyle;
  tailTipHex?: string;
}

const COAT_VARIANTS: Record<CatCoat, CatVariantSpec[]> = {
  calico: [
    {
      baseHex: '#FFFDF8',
      shadeHex: '#F3ECE0',
      patchHex: '#F08E42',
      patch2Hex: '#3B3432',
      bellyHex: '#FFFFFF',
      innerEarHex: '#F8B6C2',
      noseHex: '#F28A9E',
      eyeLeftHex: '#4E7D4A',
      eyeRightHex: '#4E7D4A',
      collarHex: '#8459B0',
      marking: 'patchwork',
      accessory: 'bell',
      earStyle: 'perky',
      tailTipHex: '#F08E42',
    },
    {
      baseHex: '#FFF9F0',
      shadeHex: '#F2E5D5',
      patchHex: '#F2B179',
      patch2Hex: '#8E99A8',
      bellyHex: '#FFFDF9',
      innerEarHex: '#F7C2CC',
      noseHex: '#F296A8',
      eyeLeftHex: '#D1913B',
      eyeRightHex: '#D1913B',
      collarHex: '#E07A9B',
      marking: 'heart_cheek',
      accessory: 'flower',
      earStyle: 'tufted',
      tailTipHex: '#8E99A8',
    },
    {
      baseHex: '#FFFBF3',
      shadeHex: '#EFE3D1',
      patchHex: '#DF743A',
      patch2Hex: '#594238',
      bellyHex: '#FFFFFF',
      innerEarHex: '#F5B0BD',
      noseHex: '#E88394',
      eyeLeftHex: '#3A7D8C',
      eyeRightHex: '#3A7D8C',
      collarHex: '#2F6B4F',
      marking: 'cow_spots',
      accessory: 'bowtie',
      earStyle: 'wide_round',
      tailTipHex: '#FFFDF8',
    },
    {
      baseHex: '#FBF5EC',
      shadeHex: '#EBDFCE',
      patchHex: '#E89B4C',
      patch2Hex: '#2E2B2A',
      bellyHex: '#FFFFFF',
      innerEarHex: '#F7B7C2',
      noseHex: '#EA8697',
      eyeLeftHex: '#C77A28',
      eyeRightHex: '#4888A8',
      collarHex: '#C44D6D',
      marking: 'harlequin',
      accessory: 'star',
      earStyle: 'folded',
      tailTipHex: '#E89B4C',
    },
    {
      baseHex: '#FFF6EB',
      shadeHex: '#EEDBC8',
      patchHex: '#D96528',
      patch2Hex: '#332C2A',
      bellyHex: '#FFFDF8',
      innerEarHex: '#F4AAB8',
      noseHex: '#463733',
      eyeLeftHex: '#5A9454',
      eyeRightHex: '#5A9454',
      collarHex: '#D9822B',
      marking: 'tortie_marbled',
      accessory: 'scarf',
      earStyle: 'tufted',
      tailTipHex: '#332C2A',
    },
    {
      baseHex: '#FCF7F2',
      shadeHex: '#ECE1D7',
      patchHex: '#F0A46C',
      patch2Hex: '#63565C',
      bellyHex: '#FFFFFF',
      innerEarHex: '#F8BCC8',
      noseHex: '#EF92A3',
      eyeLeftHex: '#4F7FA8',
      eyeRightHex: '#C98A32',
      collarHex: '#3A7D8C',
      marking: 'spotted',
      accessory: 'ribbon',
      earStyle: 'perky',
      tailTipHex: '#F0A46C',
    },
  ],
  ginger: [
    {
      baseHex: '#F6AA58',
      shadeHex: '#E38F3D',
      patchHex: '#C96822',
      patch2Hex: '#FFF3DF',
      bellyHex: '#FFF5E4',
      innerEarHex: '#F7B4BE',
      noseHex: '#EA7D8C',
      eyeLeftHex: '#4E8248',
      eyeRightHex: '#4E8248',
      collarHex: '#2F6B4F',
      marking: 'tabby_stripes',
      accessory: 'bandana',
      earStyle: 'perky',
      tailTipHex: '#FFF3DF',
    },
    {
      baseHex: '#FAD08A',
      shadeHex: '#EAB86B',
      patchHex: '#D88D3B',
      patch2Hex: '#FFF9ED',
      bellyHex: '#FFFDF7',
      innerEarHex: '#F9C0C8',
      noseHex: '#F0909E',
      eyeLeftHex: '#597C9E',
      eyeRightHex: '#597C9E',
      collarHex: '#C26D27',
      marking: 'socks_bib',
      accessory: 'bowtie',
      earStyle: 'folded',
      tailTipHex: '#FFF9ED',
    },
    {
      baseHex: '#E88B48',
      shadeHex: '#D17132',
      patchHex: '#A64D1E',
      patch2Hex: '#FCE7CA',
      bellyHex: '#FDECD6',
      innerEarHex: '#F2A4B0',
      noseHex: '#D96F7C',
      eyeLeftHex: '#B87821',
      eyeRightHex: '#B87821',
      collarHex: '#35699E',
      marking: 'spotted',
      accessory: 'bell',
      earStyle: 'tufted',
      tailTipHex: '#A64D1E',
    },
    {
      baseHex: '#F4B678',
      shadeHex: '#E39D5B',
      patchHex: '#CF7430',
      patch2Hex: '#FFFFFF',
      bellyHex: '#FFFFFF',
      innerEarHex: '#F7B8C2',
      noseHex: '#EC8596',
      eyeLeftHex: '#3C7A68',
      eyeRightHex: '#3C7A68',
      collarHex: '#C44D6D',
      marking: 'bicolor_mask',
      accessory: 'flower',
      earStyle: 'wide_round',
      tailTipHex: '#FFFFFF',
    },
    {
      baseHex: '#F09A49',
      shadeHex: '#D97F30',
      patchHex: '#9E4B1B',
      patch2Hex: '#FFF4E2',
      bellyHex: '#FFF8EC',
      innerEarHex: '#F5B0BC',
      noseHex: '#E37A8B',
      eyeLeftHex: '#D99B26',
      eyeRightHex: '#D99B26',
      collarHex: '#3B7A57',
      marking: 'harlequin',
      accessory: 'leaf',
      earStyle: 'perky',
      tailTipHex: '#FFF4E2',
    },
    {
      baseHex: '#F9C478',
      shadeHex: '#E7AB58',
      patchHex: '#C97828',
      patch2Hex: '#8E491E',
      bellyHex: '#FFF9EE',
      innerEarHex: '#F7B8C4',
      noseHex: '#EA8496',
      eyeLeftHex: '#4A8972',
      eyeRightHex: '#4A8972',
      collarHex: '#7B4FA3',
      marking: 'tortie_marbled',
      accessory: 'scarf',
      earStyle: 'tufted',
      tailTipHex: '#8E491E',
    },
  ],
  tuxedo: [
    {
      baseHex: '#32373D',
      shadeHex: '#22262B',
      patchHex: '#FFFFFF',
      patch2Hex: '#1D2024',
      bellyHex: '#FFFFFF',
      innerEarHex: '#E69EAD',
      noseHex: '#E98B9E',
      eyeLeftHex: '#D9A536',
      eyeRightHex: '#D9A536',
      collarHex: '#C44D6D',
      marking: 'bicolor_mask',
      accessory: 'bowtie',
      earStyle: 'perky',
      tailTipHex: '#FFFFFF',
    },
    {
      baseHex: '#433A38',
      shadeHex: '#312927',
      patchHex: '#FFFDF8',
      patch2Hex: '#26201F',
      bellyHex: '#FFFDF8',
      innerEarHex: '#EBA8B5',
      noseHex: '#E68B9C',
      eyeLeftHex: '#5CA372',
      eyeRightHex: '#5CA372',
      collarHex: '#D9822B',
      marking: 'socks_bib',
      accessory: 'bell',
      earStyle: 'tufted',
      tailTipHex: '#FFFDF8',
    },
    {
      baseHex: '#292F3B',
      shadeHex: '#1B2029',
      patchHex: '#F4F7FA',
      patch2Hex: '#171B22',
      bellyHex: '#F4F7FA',
      innerEarHex: '#DDA2B2',
      noseHex: '#4B4448',
      eyeLeftHex: '#5FA2D4',
      eyeRightHex: '#5FA2D4',
      collarHex: '#2F6B4F',
      marking: 'heart_cheek',
      accessory: 'star',
      earStyle: 'perky',
      tailTipHex: '#F4F7FA',
    },
    {
      baseHex: '#3D4249',
      shadeHex: '#2B2F36',
      patchHex: '#FFFFFF',
      patch2Hex: '#24282E',
      bellyHex: '#FFFFFF',
      innerEarHex: '#EAA5B3',
      noseHex: '#EE95A7',
      eyeLeftHex: '#E0A83E',
      eyeRightHex: '#5CA372',
      collarHex: '#7B4FA3',
      marking: 'cow_spots',
      accessory: 'bandana',
      earStyle: 'folded',
      tailTipHex: '#FFFFFF',
    },
    {
      baseHex: '#2B2930',
      shadeHex: '#1B191F',
      patchHex: '#FFFFFF',
      patch2Hex: '#635B6E',
      bellyHex: '#FFFFFF',
      innerEarHex: '#E8A5B4',
      noseHex: '#F090A4',
      eyeLeftHex: '#66B583',
      eyeRightHex: '#66B583',
      collarHex: '#E07A9B',
      marking: 'harlequin',
      accessory: 'ribbon',
      earStyle: 'wide_round',
      tailTipHex: '#FFFFFF',
    },
    {
      baseHex: '#393433',
      shadeHex: '#272322',
      patchHex: '#F8EFE3',
      patch2Hex: '#C28A52',
      bellyHex: '#FFFBF5',
      innerEarHex: '#E8A8B3',
      noseHex: '#3A3230',
      eyeLeftHex: '#E2AC3B',
      eyeRightHex: '#E2AC3B',
      collarHex: '#2E7D6F',
      marking: 'classic',
      accessory: 'scarf',
      earStyle: 'tufted',
      tailTipHex: '#F8EFE3',
    },
  ],
  siamese: [
    {
      baseHex: '#F6EBD8',
      shadeHex: '#E6D6BC',
      patchHex: '#594235',
      patch2Hex: '#76B0E3',
      bellyHex: '#FBF4E7',
      innerEarHex: '#4A362C',
      noseHex: '#4A362C',
      eyeLeftHex: '#3A82C9',
      eyeRightHex: '#3A82C9',
      collarHex: '#C44D6D',
      marking: 'pointed',
      accessory: 'bell',
      earStyle: 'perky',
      tailTipHex: '#594235',
    },
    {
      baseHex: '#F7F1EB',
      shadeHex: '#E6DDD5',
      patchHex: '#8E7D8B',
      patch2Hex: '#9CC4E8',
      bellyHex: '#FCF8F4',
      innerEarHex: '#776674',
      noseHex: '#7A6876',
      eyeLeftHex: '#4F9AD8',
      eyeRightHex: '#4F9AD8',
      collarHex: '#7B4FA3',
      marking: 'pointed',
      accessory: 'flower',
      earStyle: 'tufted',
      tailTipHex: '#8E7D8B',
    },
    {
      baseHex: '#FBF2E4',
      shadeHex: '#ECE0CC',
      patchHex: '#D8824B',
      patch2Hex: '#7FB7E5',
      bellyHex: '#FFF9F0',
      innerEarHex: '#C26C39',
      noseHex: '#D97F78',
      eyeLeftHex: '#3989CC',
      eyeRightHex: '#3989CC',
      collarHex: '#2F6B4F',
      marking: 'pointed',
      accessory: 'bowtie',
      earStyle: 'perky',
      tailTipHex: '#D8824B',
    },
    {
      baseHex: '#F2ECE8',
      shadeHex: '#E0D8D2',
      patchHex: '#6E7A8A',
      patch2Hex: '#8CC0EA',
      bellyHex: '#F9F6F3',
      innerEarHex: '#5A6575',
      noseHex: '#5A6575',
      eyeLeftHex: '#2E7AC4',
      eyeRightHex: '#2E7AC4',
      collarHex: '#D9822B',
      marking: 'pointed',
      accessory: 'star',
      earStyle: 'folded',
      tailTipHex: '#6E7A8A',
    },
    {
      baseHex: '#EFE2CE',
      shadeHex: '#DFCEB5',
      patchHex: '#3F2D24',
      patch2Hex: '#70AEE3',
      bellyHex: '#FAF3E6',
      innerEarHex: '#33241C',
      noseHex: '#33241C',
      eyeLeftHex: '#2570BA',
      eyeRightHex: '#2570BA',
      collarHex: '#B84B6E',
      marking: 'pointed',
      accessory: 'ribbon',
      earStyle: 'wide_round',
      tailTipHex: '#3F2D24',
    },
    {
      baseHex: '#F9F3EC',
      shadeHex: '#E9DFD4',
      patchHex: '#A0745A',
      patch2Hex: '#8EC2EB',
      bellyHex: '#FFFDF9',
      innerEarHex: '#855C44',
      noseHex: '#8F624E',
      eyeLeftHex: '#3F8ED0',
      eyeRightHex: '#3F8ED0',
      collarHex: '#3D7A5E',
      marking: 'pointed',
      accessory: 'leaf',
      earStyle: 'tufted',
      tailTipHex: '#A0745A',
    },
  ],
  grey_blue: [
    {
      baseHex: '#93A3B3',
      shadeHex: '#7A8C9E',
      patchHex: '#627385',
      patch2Hex: '#E2E9F0',
      bellyHex: '#DCE4EC',
      innerEarHex: '#E5ADB9',
      noseHex: '#6B747E',
      eyeLeftHex: '#D99B32',
      eyeRightHex: '#D99B32',
      collarHex: '#35699E',
      marking: 'classic',
      accessory: 'bell',
      earStyle: 'folded',
      tailTipHex: '#627385',
    },
    {
      baseHex: '#B3BDC7',
      shadeHex: '#9AA7B4',
      patchHex: '#6B7885',
      patch2Hex: '#F2F5F8',
      bellyHex: '#EEF2F6',
      innerEarHex: '#F0B8C4',
      noseHex: '#D98E9A',
      eyeLeftHex: '#4E8F71',
      eyeRightHex: '#4E8F71',
      collarHex: '#2F6B4F',
      marking: 'tabby_stripes',
      accessory: 'bandana',
      earStyle: 'tufted',
      tailTipHex: '#6B7885',
    },
    {
      baseHex: '#9B96AE',
      shadeHex: '#847E99',
      patchHex: '#6E6882',
      patch2Hex: '#ECEAF3',
      bellyHex: '#EAE7F2',
      innerEarHex: '#F0B7C5',
      noseHex: '#7C7085',
      eyeLeftHex: '#5693C4',
      eyeRightHex: '#5693C4',
      collarHex: '#C44D6D',
      marking: 'socks_bib',
      accessory: 'flower',
      earStyle: 'perky',
      tailTipHex: '#FFFFFF',
    },
    {
      baseHex: '#84909C',
      shadeHex: '#6D7A87',
      patchHex: '#54616E',
      patch2Hex: '#FFFFFF',
      bellyHex: '#FFFFFF',
      innerEarHex: '#E8AEB9',
      noseHex: '#E490A0',
      eyeLeftHex: '#D49A2A',
      eyeRightHex: '#D49A2A',
      collarHex: '#C26D27',
      marking: 'bicolor_mask',
      accessory: 'bowtie',
      earStyle: 'wide_round',
      tailTipHex: '#FFFFFF',
    },
    {
      baseHex: '#A7B4BE',
      shadeHex: '#8E9DA8',
      patchHex: '#586773',
      patch2Hex: '#F8FAFC',
      bellyHex: '#F4F7FA',
      innerEarHex: '#F0B6C4',
      noseHex: '#616E7A',
      eyeLeftHex: '#4D947E',
      eyeRightHex: '#D99B32',
      collarHex: '#8459B0',
      marking: 'cow_spots',
      accessory: 'scarf',
      earStyle: 'perky',
      tailTipHex: '#F8FAFC',
    },
    {
      baseHex: '#7E8899',
      shadeHex: '#667183',
      patchHex: '#495365',
      patch2Hex: '#D7DCE6',
      bellyHex: '#E8ECF4',
      innerEarHex: '#E6AAB8',
      noseHex: '#4F5768',
      eyeLeftHex: '#DF9F2B',
      eyeRightHex: '#DF9F2B',
      collarHex: '#2F6B4F',
      marking: 'spotted',
      accessory: 'leaf',
      earStyle: 'tufted',
      tailTipHex: '#495365',
    },
  ],
  white_cream: [
    {
      baseHex: '#FCF9F2',
      shadeHex: '#EFE8DA',
      patchHex: '#F2DEC6',
      patch2Hex: '#F4A6B6',
      bellyHex: '#FFFFFF',
      innerEarHex: '#F8BDC8',
      noseHex: '#F294A6',
      eyeLeftHex: '#D98C2B',
      eyeRightHex: '#4E98C2',
      collarHex: '#2F6B4F',
      marking: 'classic',
      accessory: 'flower',
      earStyle: 'perky',
      tailTipHex: '#F2DEC6',
    },
    {
      baseHex: '#F7EFE2',
      shadeHex: '#E8DBC8',
      patchHex: '#DFC09C',
      patch2Hex: '#FFFDF8',
      bellyHex: '#FFFDF9',
      innerEarHex: '#F5B5C1',
      noseHex: '#EA8D9D',
      eyeLeftHex: '#4F8967',
      eyeRightHex: '#4F8967',
      collarHex: '#C44D6D',
      marking: 'heart_cheek',
      accessory: 'bowtie',
      earStyle: 'folded',
      tailTipHex: '#DFC09C',
    },
    {
      baseHex: '#FFF8F3',
      shadeHex: '#F4E5DB',
      patchHex: '#F2B89B',
      patch2Hex: '#FFFFFF',
      bellyHex: '#FFFFFF',
      innerEarHex: '#F9C0CB',
      noseHex: '#F292A4',
      eyeLeftHex: '#5A9BD4',
      eyeRightHex: '#5A9BD4',
      collarHex: '#7B4FA3',
      marking: 'spotted',
      accessory: 'star',
      earStyle: 'tufted',
      tailTipHex: '#F2B89B',
    },
    {
      baseHex: '#F4EFE8',
      shadeHex: '#E5DDD3',
      patchHex: '#C7B6A4',
      patch2Hex: '#FFFFFF',
      bellyHex: '#FFFFFF',
      innerEarHex: '#F2B4C0',
      noseHex: '#E88B9C',
      eyeLeftHex: '#C78A32',
      eyeRightHex: '#C78A32',
      collarHex: '#35699E',
      marking: 'tabby_stripes',
      accessory: 'bell',
      earStyle: 'wide_round',
      tailTipHex: '#C7B6A4',
    },
    {
      baseHex: '#FFFDF9',
      shadeHex: '#F3ECE2',
      patchHex: '#E5B486',
      patch2Hex: '#B6A294',
      bellyHex: '#FFFFFF',
      innerEarHex: '#F8BDC9',
      noseHex: '#F18FA2',
      eyeLeftHex: '#498A7A',
      eyeRightHex: '#498A7A',
      collarHex: '#E07A9B',
      marking: 'harlequin',
      accessory: 'ribbon',
      earStyle: 'perky',
      tailTipHex: '#E5B486',
    },
    {
      baseHex: '#F8F2E9',
      shadeHex: '#EAE0D2',
      patchHex: '#D8B28E',
      patch2Hex: '#8E7B6D',
      bellyHex: '#FFFDF9',
      innerEarHex: '#F4B6C2',
      noseHex: '#E78B9C',
      eyeLeftHex: '#4F94C9',
      eyeRightHex: '#D1913B',
      collarHex: '#2F6B4F',
      marking: 'cow_spots',
      accessory: 'leaf',
      earStyle: 'folded',
      tailTipHex: '#8E7B6D',
    },
  ],
};

const EYE_STYLES: EyeStyle[] = [
  'round_sparkle',
  'almond_cool',
  'sleepy_gentle',
  'wide_kitten',
  'starry',
];
const FACE_DETAILS: FaceDetail[] = [
  'none',
  'freckles',
  'eyebrow_dots',
  'beauty_mark',
  'forehead_diamond',
  'nose_bridge',
];
const HAIR_STYLES: HairStyle[] = [
  'classic_tuft',
  'curly_swirl',
  'spiky_bangs',
  'fluffy_mane',
];
const TAIL_STYLES: TailStyle[] = [
  'curved_plush',
  'fluffy_squirrel',
  'long_striped',
  'bobtail',
];
const MOUTH_STYLES: MouthStyle[] = ['classic_w', 'tiny_smile', 'cat_fang'];

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export const CatSvg: React.FC<CatSvgProps> = ({
  coat,
  stage = 2,
  animState = 'idle',
  chubby = false,
  plumpness,
  thin = false,
  locked = false,
  variantSeed,
  size = 120,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const meta = CAT_COATS[coat];
  const variants = COAT_VARIANTS[coat];
  const seedKey = variantSeed || coat;
  const seedHash = hashSeed(seedKey);
  const spec = variants[seedHash % variants.length];

  // Independent facial & morphological traits derived from secondary hashes so every cat looks unmistakably individual
  const eyeStyle = EYE_STYLES[hashSeed(`${seedKey}:eye`) % EYE_STYLES.length];
  const faceDetail = FACE_DETAILS[hashSeed(`${seedKey}:face`) % FACE_DETAILS.length];
  const hairStyle = HAIR_STYLES[hashSeed(`${seedKey}:hair`) % HAIR_STYLES.length];
  const tailStyle = TAIL_STYLES[hashSeed(`${seedKey}:tail`) % TAIL_STYLES.length];
  const mouthStyle = MOUTH_STYLES[hashSeed(`${seedKey}:mouth`) % MOUTH_STYLES.length];

  const ink = '#362B26';

  if (locked) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 120 120"
        fill="none"
        className={`select-none overflow-hidden shrink-0 ${className}`}
        aria-label="น้องแมวปริศนา (ยังไม่ปลดล็อค)"
      >
        <ellipse
          cx="60"
          cy="108"
          rx="23"
          ry="5"
          fill="currentColor"
          className="text-black/10 dark:text-white/10"
        />
        <g className="cat-anim-breathe">
          <path
            d="M80 92 C95 92, 103 76, 97 65 C93 58, 86 62, 89 69 C92 75, 88 83, 79 84 Z"
            fill="#CBD2CE"
            className="dark:fill-[#2B3731]"
            stroke="#7B8780"
            strokeWidth="2"
            strokeDasharray="4 3"
          />
          <ellipse
            cx="60"
            cy="84"
            rx="24"
            ry="20"
            fill="#D9DFDC"
            className="dark:fill-[#26322C]"
            stroke="#7B8780"
            strokeWidth="2.2"
            strokeDasharray="4 3"
          />
          <path
            d="M37 45 L35 21 Q35 17 40 20 L53 33 Z"
            fill="#D9DFDC"
            className="dark:fill-[#26322C]"
            stroke="#7B8780"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M83 45 L85 21 Q85 17 80 20 L67 33 Z"
            fill="#D9DFDC"
            className="dark:fill-[#26322C]"
            stroke="#7B8780"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <ellipse
            cx="60"
            cy="53"
            rx="25.5"
            ry="21.5"
            fill="#E3E8E5"
            className="dark:fill-[#2D3A33]"
            stroke="#7B8780"
            strokeWidth="2.2"
            strokeDasharray="4 3"
          />
          <text
            x="60"
            y="60"
            textAnchor="middle"
            fontSize="24"
            fontWeight="700"
            fill="#5E6B63"
            className="dark:fill-[#9BB0A4]"
          >
            ?
          </text>
          <path
            d="M24 31 L25.5 34.5 L29 36 L25.5 37.5 L24 41 L22.5 37.5 L19 36 L22.5 34.5 Z"
            fill="#D19A15"
            opacity="0.75"
          />
          <path
            d="M96 26 L97.2 28.8 L100 30 L97.2 31.2 L96 34 L94.8 31.2 L92 30 L94.8 28.8 Z"
            fill="#2F6B4F"
            opacity="0.75"
          />
        </g>
      </svg>
    );
  }

  const stageScale = stage === 1 ? 0.82 : stage === 2 ? 0.92 : stage === 3 ? 0.99 : 1.03;
  const stageTranslateY = stage === 1 ? 13 : stage === 2 ? 6.5 : stage === 3 ? 1 : -1;

  const isEating = animState === 'eating';
  const isHappy = animState === 'happy';
  const isHungry = animState === 'hungry' || thin;
  const isSleeping = animState === 'sleeping';
  const isScratching = animState === 'scratching';
  const isGrooming = animState === 'grooming';
  const isWalking = animState === 'walking';
  const isPlaying = animState === 'playing';

  const resolvedPlumpness =
    typeof plumpness === 'number'
      ? Math.max(-0.5, Math.min(1.5, thin ? -0.5 : plumpness))
      : thin
      ? -0.5
      : chubby
      ? 0.9
      : 0;
  const effectiveChubby = !thin && (chubby || resolvedPlumpness >= 0.65);

  const bodyRx =
    resolvedPlumpness < 0
      ? 26 + resolvedPlumpness * 11
      : 26 + resolvedPlumpness * 7.5;
  const bodyRy =
    resolvedPlumpness < 0
      ? 22 + resolvedPlumpness * 5
      : 22 + resolvedPlumpness * 3.8;
  const bodyCy =
    resolvedPlumpness < 0
      ? 83 - resolvedPlumpness * 4
      : 83 - resolvedPlumpness * 1.2;

  const headRx =
    resolvedPlumpness < 0
      ? 27.5 + resolvedPlumpness * 4
      : 27.5 + resolvedPlumpness * 2.2;
  const headRy =
    resolvedPlumpness < 0
      ? 23 + resolvedPlumpness * 3
      : 23 + resolvedPlumpness * 1.2;
  const bellyRx =
    resolvedPlumpness < 0
      ? 10
      : 13.5 + resolvedPlumpness * 5.2;
  const shadowRx =
    resolvedPlumpness < 0
      ? 21
      : (stage === 1 ? 22 : 28.5) + resolvedPlumpness * 5.5;

  const isDarkFace = coat === 'tuxedo' || spec.marking === 'pointed';
  const closedEyeStroke =
    coat === 'tuxedo' ? '#FFFDF8' : spec.marking === 'pointed' ? '#FFF9EE' : ink;
  const detailMarkColor = isDarkFace ? '#FFF4E6' : spec.patchHex;

  const pawFill =
    spec.marking === 'socks_bib' ||
    spec.marking === 'bicolor_mask' ||
    spec.marking === 'harlequin'
      ? '#FFFFFF'
      : spec.marking === 'pointed'
      ? spec.patchHex
      : spec.baseHex;

  const leftEarFill =
    spec.marking === 'patchwork' ||
    spec.marking === 'pointed' ||
    spec.marking === 'harlequin' ||
    spec.marking === 'tortie_marbled'
      ? spec.patchHex
      : spec.baseHex;
  const rightEarFill =
    spec.marking === 'patchwork' || spec.marking === 'tortie_marbled'
      ? spec.patch2Hex
      : spec.marking === 'pointed'
      ? spec.patchHex
      : spec.marking === 'cow_spots'
      ? spec.patchHex
      : spec.baseHex;

  const bodyAnimClass = isEating
    ? 'cat-anim-eat'
    : isWalking
    ? 'cat-anim-walk'
    : isPlaying
    ? 'cat-anim-play'
    : 'cat-anim-breathe';

  const leftEarTransform = thin ? 'rotate(-14 44 36)' : undefined;
  const rightEarTransform = thin ? 'rotate(14 76 36)' : undefined;

  const tailFill =
    spec.marking === 'patchwork' || spec.marking === 'tortie_marbled'
      ? spec.patch2Hex
      : spec.marking === 'pointed' || spec.marking === 'harlequin'
      ? spec.patchHex
      : spec.baseHex;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      className={`select-none overflow-hidden shrink-0 ${className}`}
      aria-label={`${meta.nameTh} ระยะที่ ${stage}${effectiveChubby ? ' (ตุ้ยนุ้ย)' : thin ? ' (ผอมหิว)' : ''}`}
    >
      <defs>
        <clipPath id={`body-clip-${uid}`}>
          <ellipse cx="60" cy={bodyCy} rx={bodyRx} ry={bodyRy} />
        </clipPath>
        <clipPath id={`head-clip-${uid}`}>
          <ellipse cx="60" cy="51.5" rx={headRx} ry={headRy} />
        </clipPath>
        <radialGradient id={`cheek-grad-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FF8CA4" stopOpacity={effectiveChubby ? '0.85' : '0.68'} />
          <stop offset="100%" stopColor="#FF8CA4" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`body-grad-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={spec.baseHex} />
          <stop offset="100%" stopColor={spec.shadeHex} />
        </linearGradient>
        <linearGradient id={`head-grad-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={spec.baseHex} />
          <stop offset="100%" stopColor={spec.shadeHex} />
        </linearGradient>
      </defs>

      {/* Soft ground shadow */}
      <ellipse
        cx="60"
        cy="108"
        rx={shadowRx}
        ry="5.2"
        fill="currentColor"
        className="text-black/10 dark:text-white/10"
      />

      {/* Stage 4 Champion warm glow */}
      {stage === 4 && !thin && (
        <circle cx="60" cy="60" r="48" fill={spec.collarHex} opacity="0.09" />
      )}

      <g
        transform={`translate(0 ${stageTranslateY}) scale(${stageScale})`}
        style={{ transformOrigin: '60px 107px' }}
      >
        <g className={bodyAnimClass}>
          {/* Diverse Tail Styles */}
          <g className={isSleeping ? '' : 'cat-anim-tail'}>
            {isSleeping ? (
              <path
                d="M80 95 C96 98, 104 90, 96 84 C89 79, 83 88, 78 90 Z"
                fill={tailFill}
                stroke={ink}
                strokeWidth="2.3"
                strokeLinejoin="round"
              />
            ) : thin ? (
              <path
                d="M78 93 C91 96, 98 88, 95 81 C92 77, 86 81, 87 86 C87 89, 83 90, 77 89 Z"
                fill={tailFill}
                stroke={ink}
                strokeWidth="2.3"
                strokeLinejoin="round"
              />
            ) : tailStyle === 'bobtail' ? (
              <g>
                <circle
                  cx="89"
                  cy="86"
                  r="8.2"
                  fill={tailFill}
                  stroke={ink}
                  strokeWidth="2.3"
                />
                {spec.tailTipHex && (
                  <circle cx="91" cy="84" r="3.6" fill={spec.tailTipHex} opacity="0.9" />
                )}
              </g>
            ) : tailStyle === 'fluffy_squirrel' ? (
              <g>
                <path
                  d="M79 93 C99 95, 113 78, 108 58 C105 49, 92 48, 89 58 C86 67, 92 74, 88 80 C85 84, 81 84, 78 84 Z"
                  fill={tailFill}
                  stroke={ink}
                  strokeWidth="2.3"
                  strokeLinejoin="round"
                />
                {spec.tailTipHex && (
                  <ellipse
                    cx="99"
                    cy="57"
                    rx="6.2"
                    ry="5.2"
                    transform="rotate(-18 99 57)"
                    fill={spec.tailTipHex}
                    opacity="0.92"
                  />
                )}
              </g>
            ) : tailStyle === 'long_striped' ? (
              <g>
                <path
                  d="M80 92 C99 94, 108 82, 106 67 C105 56, 97 50, 93 56 C90 61, 96 66, 96 73 C95 81, 88 84, 79 84 Z"
                  fill={tailFill}
                  stroke={ink}
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
                <g stroke={spec.patchHex} strokeWidth="2.4" strokeLinecap="round" opacity="0.85">
                  <path d="M97 62 L104 61" />
                  <path d="M98 70 L105 70" />
                  <path d="M94 78 L101 80" />
                </g>
                {spec.tailTipHex && (
                  <circle
                    cx="96"
                    cy="55"
                    r="3.8"
                    fill={spec.tailTipHex}
                    stroke={ink}
                    strokeWidth="1.4"
                  />
                )}
              </g>
            ) : (
              <g>
                <path
                  d="M80 92 C98 93, 110 73, 101 59 C96 51, 86 57, 90 67 C93 74, 89 83, 79 84 Z"
                  fill={tailFill}
                  stroke={ink}
                  strokeWidth="2.3"
                  strokeLinejoin="round"
                />
                {spec.marking === 'tabby_stripes' && (
                  <g stroke={spec.patchHex} strokeWidth="2.6" strokeLinecap="round">
                    <path d="M94 64 C98 64, 100 66, 99 69" />
                    <path d="M93 72 C97 72, 99 75, 97 78" />
                    <path d="M89 80 C93 81, 95 84, 92 86" />
                  </g>
                )}
                {spec.tailTipHex && (
                  <circle
                    cx="96.5"
                    cy="62"
                    r="4.5"
                    fill={spec.tailTipHex}
                    stroke={ink}
                    strokeWidth="1.5"
                  />
                )}
              </g>
            )}
          </g>

          {/* Torso / Body */}
          <ellipse
            cx="60"
            cy={bodyCy}
            rx={bodyRx}
            ry={bodyRy}
            fill={`url(#body-grad-${uid})`}
            stroke={ink}
            strokeWidth="2.4"
          />

          {/* Coat Body Patterns inside Body Clip */}
          <g clipPath={`url(#body-clip-${uid})`}>
            {/* Soft belly cloud */}
            <ellipse
              cx="60"
              cy={bodyCy + 7}
              rx={bellyRx}
              ry={thin ? 11 : 13.5 + Math.max(0, resolvedPlumpness) * 1.8}
              fill={spec.bellyHex}
              opacity={spec.marking === 'pointed' ? 0.78 : 0.92}
            />

            {spec.marking === 'patchwork' && (
              <>
                <circle cx="38" cy="77" r="15.5" fill={spec.patchHex} />
                <circle cx="81" cy="86" r="14.5" fill={spec.patch2Hex} />
                <circle cx="44" cy="95" r="8" fill={spec.patch2Hex} opacity="0.85" />
              </>
            )}

            {spec.marking === 'cow_spots' && (
              <>
                <ellipse cx="40" cy="78" rx="11" ry="8.5" transform="rotate(-18 40 78)" fill={spec.patchHex} />
                <ellipse cx="80" cy="83" rx="10.5" ry="7.5" transform="rotate(20 80 83)" fill={spec.patch2Hex} opacity="0.92" />
                <circle cx="47" cy="95" r="6" fill={spec.patchHex} opacity="0.85" />
                <circle cx="72" cy="96" r="5" fill={spec.patchHex} opacity="0.8" />
              </>
            )}

            {spec.marking === 'harlequin' && (
              <>
                <path d="M30 68 Q48 76 44 102 L26 102 Z" fill={spec.patchHex} opacity="0.92" />
                <ellipse cx="82" cy="82" rx="10" ry="11" fill={spec.patch2Hex} opacity="0.85" />
              </>
            )}

            {spec.marking === 'tortie_marbled' && (
              <>
                <circle cx="39" cy="76" r="12" fill={spec.patchHex} opacity="0.8" />
                <circle cx="48" cy="87" r="9" fill={spec.patch2Hex} opacity="0.65" />
                <circle cx="79" cy="78" r="11" fill={spec.patch2Hex} opacity="0.72" />
                <circle cx="74" cy="92" r="8.5" fill={spec.patchHex} opacity="0.78" />
              </>
            )}

            {spec.marking === 'tabby_stripes' && (
              <g stroke={spec.patchHex} strokeWidth="3.2" strokeLinecap="round" opacity="0.85">
                <path d="M33 74 Q43 77 48 74" />
                <path d="M31 82 Q42 85 46 82" />
                <path d="M34 90 Q43 92 47 89" />
                <path d="M87 74 Q77 77 72 74" />
                <path d="M89 82 Q78 85 74 82" />
                <path d="M86 90 Q77 92 73 89" />
              </g>
            )}

            {spec.marking === 'spotted' && (
              <g fill={spec.patchHex} opacity="0.82">
                <ellipse cx="42" cy="77" rx="4.5" ry="3.5" transform="rotate(-15 42 77)" />
                <ellipse cx="39" cy="88" rx="5" ry="3.8" transform="rotate(10 39 88)" />
                <ellipse cx="78" cy="78" rx="4.5" ry="3.5" transform="rotate(18 78 78)" />
                <ellipse cx="81" cy="89" rx="5.2" ry="3.6" transform="rotate(-12 81 89)" />
                <circle cx="72" cy="94" r="3.2" fill={spec.patch2Hex} opacity="0.7" />
              </g>
            )}

            {(spec.marking === 'bicolor_mask' || spec.marking === 'socks_bib') && (
              <path
                d="M45 64 Q60 98 75 64 L73 106 L47 106 Z"
                fill={spec.bellyHex}
              />
            )}

            {spec.marking === 'heart_cheek' && (
              <>
                <circle cx="40" cy="80" r="12" fill={spec.patchHex} opacity="0.75" />
                <circle cx="79" cy="85" r="11" fill={spec.patch2Hex} opacity="0.55" />
              </>
            )}

            {/* Subtle top fur highlight for softness */}
            <ellipse cx="52" cy={bodyCy - 12} rx="12" ry="5" fill="#FFFFFF" opacity="0.22" />
          </g>

          {/* Subtle cute round belly curve when plump/chubby */}
          {resolvedPlumpness >= 0.45 && (
            <path
              d={`M${46 - Math.min(4, resolvedPlumpness * 2.5)} 92 Q60 ${96 + resolvedPlumpness * 3} ${74 + Math.min(4, resolvedPlumpness * 2.5)} 92`}
              stroke={ink}
              strokeWidth="1.5"
              strokeLinecap="round"
              opacity={Math.min(0.36, 0.14 + resolvedPlumpness * 0.16)}
              fill="none"
            />
          )}

          {/* Re-stroke body cleanly */}
          <ellipse
            cx="60"
            cy={bodyCy}
            rx={bodyRx}
            ry={bodyRy}
            fill="none"
            stroke={ink}
            strokeWidth="2.4"
          />

          {/* Fluffy Chest Mane for fluffy_mane hairStyle */}
          {hairStyle === 'fluffy_mane' && !thin && (
            <path
              d="M44 69 Q50 78 55 73 Q60 80 65 73 Q70 78 76 69"
              fill={spec.bellyHex}
              stroke={ink}
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
          )}

          {/* Stage 2+ Unique Collar & Charm */}
          {stage >= 2 && (
            <g>
              <path
                d={`M${thin ? 43 : 40} 66.5 Q60 74.5 ${thin ? 77 : 80} 66.5 Q${thin ? 77 : 80} 71.5 60 77.5 Q${thin ? 43 : 40} 71.5 ${thin ? 43 : 40} 66.5 Z`}
                fill={spec.collarHex}
                stroke={ink}
                strokeWidth="1.9"
                strokeLinejoin="round"
              />
              {/* Collar charm */}
              {spec.accessory === 'bowtie' ? (
                <g transform="translate(60, 75.5)">
                  <polygon points="-9,-4 -1,0 -9,4" fill="#FFF7EB" stroke={ink} strokeWidth="1.4" strokeLinejoin="round" />
                  <polygon points="9,-4 1,0 9,4" fill="#FFF7EB" stroke={ink} strokeWidth="1.4" strokeLinejoin="round" />
                  <circle cx="0" cy="0" r="2.6" fill="#F6C84C" stroke={ink} strokeWidth="1.4" />
                </g>
              ) : spec.accessory === 'flower' ? (
                <g transform="translate(60, 76.5)">
                  <circle cx="0" cy="-3.5" r="2.6" fill="#FFF7F8" stroke={ink} strokeWidth="1.1" />
                  <circle cx="3.3" cy="-1" r="2.6" fill="#FFF7F8" stroke={ink} strokeWidth="1.1" />
                  <circle cx="2" cy="2.8" r="2.6" fill="#FFF7F8" stroke={ink} strokeWidth="1.1" />
                  <circle cx="-2" cy="2.8" r="2.6" fill="#FFF7F8" stroke={ink} strokeWidth="1.1" />
                  <circle cx="-3.3" cy="-1" r="2.6" fill="#FFF7F8" stroke={ink} strokeWidth="1.1" />
                  <circle cx="0" cy="0" r="2.3" fill="#F6C84C" />
                </g>
              ) : spec.accessory === 'star' ? (
                <path
                  d="M60 71 L61.8 74.6 L65.8 75.1 L62.9 77.8 L63.6 81.8 L60 79.9 L56.4 81.8 L57.1 77.8 L54.2 75.1 L58.2 74.6 Z"
                  fill="#F7D05A"
                  stroke={ink}
                  strokeWidth="1.4"
                  strokeLinejoin="round"
                />
              ) : spec.accessory === 'bandana' ? (
                <polygon
                  points="51,73 69,73 60,84.5"
                  fill={spec.collarHex}
                  stroke={ink}
                  strokeWidth="1.7"
                  strokeLinejoin="round"
                />
              ) : spec.accessory === 'scarf' ? (
                <g>
                  <path
                    d="M62 73 L70 72 L73 85 L65 86 Z"
                    fill={spec.collarHex}
                    stroke={ink}
                    strokeWidth="1.6"
                    strokeLinejoin="round"
                  />
                  <line x1="65" y1="81" x2="71" y2="80" stroke="#FFFDF8" strokeWidth="1.5" />
                </g>
              ) : spec.accessory === 'ribbon' ? (
                <g transform="translate(60, 76)">
                  <ellipse cx="-5.2" cy="-0.5" rx="4.5" ry="2.8" transform="rotate(-14 -5.2 -0.5)" fill="#F58EA6" stroke={ink} strokeWidth="1.3" />
                  <ellipse cx="5.2" cy="-0.5" rx="4.5" ry="2.8" transform="rotate(14 5.2 -0.5)" fill="#F58EA6" stroke={ink} strokeWidth="1.3" />
                  <path d="M-1.5 2 L-4.5 7.5 M1.5 2 L4.5 7.5" stroke="#F58EA6" strokeWidth="2.1" strokeLinecap="round" />
                  <circle cx="0" cy="0" r="2.2" fill="#FFD1DC" stroke={ink} strokeWidth="1.2" />
                </g>
              ) : spec.accessory === 'leaf' ? (
                <g transform="translate(60, 77)">
                  <path
                    d="M0 -4 C5 -4, 7 1, 2 5 C-3 5, -5 0, 0 -4 Z"
                    fill="#5FB57A"
                    stroke={ink}
                    strokeWidth="1.3"
                  />
                  <line x1="0" y1="-2.5" x2="1.5" y2="3.5" stroke="#285E3B" strokeWidth="1.1" />
                </g>
              ) : (
                <g>
                  <circle cx="60" cy="77" r="4.6" fill="#F6C84C" stroke={ink} strokeWidth="1.7" />
                  <line x1="56.8" y1="77.2" x2="63.2" y2="77.2" stroke={ink} strokeWidth="1.2" />
                  <circle cx="60" cy="78.2" r="1.1" fill={ink} />
                </g>
              )}
            </g>
          )}

          {/* Paws with cute toe lines / tiny pink paw pads */}
          {isScratching ? (
            <g>
              <g className="cat-anim-scratch">
                <ellipse
                  cx="36"
                  cy="73"
                  rx="6.8"
                  ry="4.8"
                  transform="rotate(-24 36 73)"
                  fill={pawFill}
                  stroke={ink}
                  strokeWidth="2.1"
                />
                <circle cx="35.5" cy="73.5" r="1.8" fill="#F59FB0" />
                <circle cx="33" cy="71.2" r="0.9" fill="#F59FB0" />
                <circle cx="35.5" cy="70.4" r="0.9" fill="#F59FB0" />
                <circle cx="38" cy="71.5" r="0.9" fill="#F59FB0" />
                <path
                  d="M25 65 L21 69 M26 70 L22 74 M28 75 L24 79"
                  stroke="#C26D27"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                />
              </g>
              <ellipse
                cx="72"
                cy="101.5"
                rx="6.4"
                ry="4.4"
                fill={pawFill}
                stroke={ink}
                strokeWidth="2.1"
              />
            </g>
          ) : isGrooming ? (
            <g>
              <ellipse
                cx="48"
                cy="101.5"
                rx="6.4"
                ry="4.4"
                fill={pawFill}
                stroke={ink}
                strokeWidth="2.1"
              />
              <g className="cat-anim-groom">
                <ellipse
                  cx="73"
                  cy="67"
                  rx="6.2"
                  ry="4.8"
                  transform="rotate(-28 73 67)"
                  fill={pawFill}
                  stroke={ink}
                  strokeWidth="2.1"
                />
                <circle cx="73" cy="67.5" r="1.7" fill="#F59FB0" />
              </g>
            </g>
          ) : isWalking ? (
            <g>
              <ellipse
                cx="44"
                cy="99.5"
                rx="6.4"
                ry="4.4"
                transform="rotate(-12 44 99.5)"
                fill={pawFill}
                stroke={ink}
                strokeWidth="2.1"
              />
              <ellipse
                cx="75"
                cy="102"
                rx="6.4"
                ry="4.4"
                transform="rotate(10 75 102)"
                fill={pawFill}
                stroke={ink}
                strokeWidth="2.1"
              />
            </g>
          ) : isPlaying ? (
            <g>
              <ellipse
                cx="41"
                cy="95"
                rx="6.4"
                ry="4.4"
                transform="rotate(-18 41 95)"
                fill={pawFill}
                stroke={ink}
                strokeWidth="2.1"
              />
              <ellipse
                cx="72"
                cy="101.5"
                rx="6.4"
                ry="4.4"
                fill={pawFill}
                stroke={ink}
                strokeWidth="2.1"
              />
              <g>
                <circle cx="24" cy="98" r="6.4" fill="#E66983" stroke={ink} strokeWidth="1.7" />
                <path d="M20 95 Q24 99 28 95" stroke="#FFFDF8" strokeWidth="1.4" fill="none" />
              </g>
            </g>
          ) : (
            <g>
              <ellipse
                cx={thin ? 51 : 49}
                cy="101.5"
                rx="6.4"
                ry="4.4"
                fill={pawFill}
                stroke={ink}
                strokeWidth="2.1"
              />
              <line x1={thin ? 49 : 47} y1="100.5" x2={thin ? 49 : 47} y2="104.5" stroke={ink} strokeWidth="1.1" opacity="0.45" />
              <line x1={thin ? 52.5 : 50.5} y1="100.5" x2={thin ? 52.5 : 50.5} y2="104.5" stroke={ink} strokeWidth="1.1" opacity="0.45" />
              <ellipse
                cx={thin ? 69 : 71}
                cy="101.5"
                rx="6.4"
                ry="4.4"
                fill={pawFill}
                stroke={ink}
                strokeWidth="2.1"
              />
              <line x1={thin ? 67.5 : 69.5} y1="100.5" x2={thin ? 67.5 : 69.5} y2="104.5" stroke={ink} strokeWidth="1.1" opacity="0.45" />
              <line x1={thin ? 71 : 73} y1="100.5" x2={thin ? 71 : 73} y2="104.5" stroke={ink} strokeWidth="1.1" opacity="0.45" />
            </g>
          )}

          {/* Head Group */}
          <g className={isSleeping ? '' : isGrooming ? 'cat-anim-groom' : 'cat-anim-head'}>
            {/* Left Ear */}
            <g className={isSleeping ? '' : 'cat-anim-ear'} transform={leftEarTransform}>
              {spec.earStyle === 'folded' ? (
                <>
                  <path
                    d="M36 44 Q33 27 43 26 Q50 26 53 33 Z"
                    fill={leftEarFill}
                    stroke={ink}
                    strokeWidth="2.3"
                    strokeLinejoin="round"
                  />
                  <path d="M39 39 Q38 30 44 30 L49 34 Z" fill={spec.innerEarHex} />
                </>
              ) : spec.earStyle === 'wide_round' ? (
                <>
                  <path
                    d="M35 43 Q29 22 41 21 Q50 21 53 32 Z"
                    fill={leftEarFill}
                    stroke={ink}
                    strokeWidth="2.4"
                    strokeLinejoin="round"
                  />
                  <path d="M38 38 Q35 26 42 26 L48.5 32.5 Z" fill={spec.innerEarHex} />
                </>
              ) : (
                <>
                  <path
                    d="M36 42 L33.5 19 Q33.5 14.5 39 17.5 L52 31 Z"
                    fill={leftEarFill}
                    stroke={ink}
                    strokeWidth="2.4"
                    strokeLinejoin="round"
                  />
                  <path d="M39 36 L37.8 22.5 L48.5 31 Z" fill={spec.innerEarHex} />
                  {spec.earStyle === 'tufted' && (
                    <path
                      d="M33.5 18 L31 13 M36 16.5 L35.5 12"
                      stroke={ink}
                      strokeWidth="1.7"
                      strokeLinecap="round"
                    />
                  )}
                </>
              )}
            </g>

            {/* Right Ear */}
            <g
              className={isSleeping ? '' : 'cat-anim-ear'}
              style={{ animationDelay: '0.6s' }}
              transform={rightEarTransform}
            >
              {spec.earStyle === 'folded' ? (
                <>
                  <path
                    d="M84 44 Q87 27 77 26 Q70 26 67 33 Z"
                    fill={rightEarFill}
                    stroke={ink}
                    strokeWidth="2.3"
                    strokeLinejoin="round"
                  />
                  <path d="M81 39 Q82 30 76 30 L71 34 Z" fill={spec.innerEarHex} />
                </>
              ) : spec.earStyle === 'wide_round' ? (
                <>
                  <path
                    d="M85 43 Q91 22 79 21 Q70 21 67 32 Z"
                    fill={rightEarFill}
                    stroke={ink}
                    strokeWidth="2.4"
                    strokeLinejoin="round"
                  />
                  <path d="M82 38 Q85 26 78 26 L71.5 32.5 Z" fill={spec.innerEarHex} />
                </>
              ) : (
                <>
                  <path
                    d="M84 42 L86.5 19 Q86.5 14.5 81 17.5 L68 31 Z"
                    fill={rightEarFill}
                    stroke={ink}
                    strokeWidth="2.4"
                    strokeLinejoin="round"
                  />
                  <path d="M81 36 L82.2 22.5 L71.5 31 Z" fill={spec.innerEarHex} />
                  {spec.earStyle === 'tufted' && (
                    <path
                      d="M86.5 18 L89 13 M84 16.5 L84.5 12"
                      stroke={ink}
                      strokeWidth="1.7"
                      strokeLinecap="round"
                    />
                  )}
                </>
              )}
            </g>

            {/* Cute Fluffy Cheek Tufts */}
            <path
              d="M34 52 L29.5 54 L33.5 57.5 L30.5 60.5 L36 61.5"
              fill={spec.baseHex}
              stroke={ink}
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M86 52 L90.5 54 L86.5 57.5 L89.5 60.5 L84 61.5"
              fill={spec.baseHex}
              stroke={ink}
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Head Base */}
            <ellipse
              cx="60"
              cy="51.5"
              rx={headRx}
              ry={headRy}
              fill={`url(#head-grad-${uid})`}
              stroke={ink}
              strokeWidth="2.4"
            />

            {/* Head Coat Patterns */}
            <g clipPath={`url(#head-clip-${uid})`}>
              {spec.marking === 'patchwork' && (
                <>
                  <circle cx="39" cy="36" r="15.5" fill={spec.patchHex} />
                  <circle cx="80" cy="37" r="14.5" fill={spec.patch2Hex} />
                </>
              )}

              {spec.marking === 'cow_spots' && (
                <>
                  <ellipse cx="42" cy="34" rx="13" ry="10" transform="rotate(-14 42 34)" fill={spec.patchHex} />
                  <circle cx="77" cy="54" r="9.5" fill={spec.patch2Hex} opacity="0.88" />
                </>
              )}

              {spec.marking === 'harlequin' && (
                <>
                  <path d="M30 26 L62 26 Q56 44 43 47 L30 47 Z" fill={spec.patchHex} />
                  <ellipse cx="77" cy="36" rx="11" ry="8.5" fill={spec.patch2Hex} opacity="0.88" />
                  <ellipse cx="60" cy="63" rx="14" ry="8" fill={spec.bellyHex} opacity="0.9" />
                </>
              )}

              {spec.marking === 'tortie_marbled' && (
                <>
                  <circle cx="43" cy="36" r="12" fill={spec.patchHex} opacity="0.82" />
                  <circle cx="76" cy="38" r="11" fill={spec.patch2Hex} opacity="0.72" />
                  <ellipse cx="60" cy="32" rx="8" ry="6" fill={spec.patchHex} opacity="0.65" />
                  <ellipse cx="60" cy="62" rx="12" ry="7.5" fill={spec.bellyHex} opacity="0.85" />
                </>
              )}

              {spec.marking === 'tabby_stripes' && (
                <>
                  <path
                    d="M52.5 32.5 L55.5 40.5 L60 34.5 L64.5 40.5 L67.5 32.5"
                    fill="none"
                    stroke={spec.patchHex}
                    strokeWidth="2.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <ellipse cx="60" cy="60.5" rx="12.5" ry="8" fill={spec.bellyHex} opacity="0.9" />
                  <path d="M33 49 H41 M34 54 H41" stroke={spec.patchHex} strokeWidth="2.3" strokeLinecap="round" />
                  <path d="M87 49 H79 M86 54 H79" stroke={spec.patchHex} strokeWidth="2.3" strokeLinecap="round" />
                </>
              )}

              {spec.marking === 'bicolor_mask' && (
                <path d="M41 75 Q49 52 60 48.5 Q71 52 79 75 Z" fill={spec.bellyHex} />
              )}

              {spec.marking === 'socks_bib' && (
                <ellipse cx="60" cy="63" rx="13" ry="8.5" fill={spec.bellyHex} />
              )}

              {spec.marking === 'pointed' && (
                <ellipse cx="60" cy="53.5" rx="17" ry="12.5" fill={spec.patchHex} />
              )}

              {spec.marking === 'spotted' && (
                <>
                  <ellipse cx="45" cy="36" rx="7" ry="5" fill={spec.patchHex} opacity="0.82" />
                  <circle cx="74" cy="36" r="5" fill={spec.patchHex} opacity="0.78" />
                  <circle cx="60" cy="33" r="3.5" fill={spec.patchHex} opacity="0.72" />
                </>
              )}

              {spec.marking === 'heart_cheek' && (
                <>
                  <circle cx="42" cy="37" r="12" fill={spec.patchHex} opacity="0.8" />
                  <path
                    d="M78 44 C78 41.5 75 41 74.3 43.2 C73.6 41 70.6 41.5 70.6 44 C70.6 47 74.3 49.5 74.3 49.5 C74.3 49.5 78 47 78 44 Z"
                    fill={spec.patchHex}
                    opacity="0.75"
                  />
                </>
              )}

              {spec.marking === 'classic' && (
                <ellipse cx="60" cy="60.5" rx="12" ry="7.5" fill={spec.bellyHex} opacity="0.7" />
              )}

              {/* Unique Individual Face Details */}
              {faceDetail === 'forehead_diamond' && (
                <polygon
                  points="60,31.5 63.2,36 60,40.5 56.8,36"
                  fill={isDarkFace ? '#FFF9F0' : spec.patchHex}
                  opacity="0.88"
                />
              )}
              {faceDetail === 'nose_bridge' && (
                <path
                  d="M57.5 34 Q60 44 62.5 34 L61.8 53 H58.2 Z"
                  fill={isDarkFace ? '#FFFDF8' : spec.bellyHex}
                  opacity="0.82"
                />
              )}

              {/* Soft forehead sheen */}
              <ellipse cx="54" cy="36" rx="10" ry="4" fill="#FFFFFF" opacity="0.2" />
            </g>

            {/* Re-stroke Head */}
            <ellipse
              cx="60"
              cy="51.5"
              rx={headRx}
              ry={headRy}
              fill="none"
              stroke={ink}
              strokeWidth="2.4"
            />

            {/* Distinct Forehead Hair / Fur Tuft Styles */}
            {hairStyle === 'curly_swirl' ? (
              <path
                d="M57 29.5 C57 23.5, 64.5 23, 64 27.5 C63.6 30, 60.2 29.8, 60.5 27.6"
                fill="none"
                stroke={ink}
                strokeWidth="2"
                strokeLinecap="round"
              />
            ) : hairStyle === 'spiky_bangs' ? (
              <path
                d="M53.5 30 L56.5 23.5 L59.5 28.5 L62.5 22.8 L65 29 L67.5 25.5 L67 30.5"
                fill={spec.baseHex}
                stroke={ink}
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : hairStyle === 'fluffy_mane' ? (
              <path
                d="M54 30 Q57 24 60 28.5 Q63 23.5 66 30"
                fill={spec.baseHex}
                stroke={ink}
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : (
              <path
                d="M57 29 Q59 24.5 61 28.5 Q63 25 64 29"
                fill={spec.baseHex}
                stroke={ink}
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {/* Stage 4 Tiny Golden Crown */}
            {stage === 4 && !thin && (
              <g transform="translate(0, -1.5)">
                <path
                  d="M50 28 L49 17 L55 22 L60 15 L65 22 L71 17 L70 28 Z"
                  fill="#F6C84C"
                  stroke={ink}
                  strokeWidth="1.9"
                  strokeLinejoin="round"
                />
                <circle cx="60" cy="23.5" r="1.7" fill="#E66983" />
              </g>
            )}

            {/* Expressive Storybook Eyes with 5 Distinct Individual Shapes */}
            {isSleeping ? (
              <g>
                <path
                  d="M43.5 50.5 Q48.5 54.8 53.5 50.5"
                  stroke={closedEyeStroke}
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  fill="none"
                />
                <path
                  d="M66.5 50.5 Q71.5 54.8 76.5 50.5"
                  stroke={closedEyeStroke}
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  fill="none"
                />
              </g>
            ) : isEating || isHappy || isGrooming ? (
              <g>
                <path
                  d="M43.5 51 Q48.5 44.5 53.5 51"
                  stroke={closedEyeStroke}
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  fill="none"
                />
                <path
                  d="M66.5 51 Q71.5 44.5 76.5 51"
                  stroke={closedEyeStroke}
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  fill="none"
                />
              </g>
            ) : (
              <g className="cat-anim-blink">
                {eyeStyle === 'almond_cool' ? (
                  <>
                    {/* Sleek almond eyes */}
                    <ellipse
                      cx="48.5"
                      cy="49.5"
                      rx="5.6"
                      ry="4.1"
                      transform="rotate(9 48.5 49.5)"
                      fill={spec.eyeLeftHex}
                      stroke={ink}
                      strokeWidth="1.2"
                    />
                    <ellipse cx="48.6" cy="49.7" rx="2.1" ry="3.4" fill="#1F1A18" />
                    <circle cx="47.2" cy="47.9" r="1.5" fill="#FFFFFF" />
                    <path d="M42.2 47.2 Q46.5 44.5 53.5 46.8" stroke={ink} strokeWidth="1.7" strokeLinecap="round" fill="none" />

                    <ellipse
                      cx="71.5"
                      cy="49.5"
                      rx="5.6"
                      ry="4.1"
                      transform="rotate(-9 71.5 49.5)"
                      fill={spec.eyeRightHex}
                      stroke={ink}
                      strokeWidth="1.2"
                    />
                    <ellipse cx="71.4" cy="49.7" rx="2.1" ry="3.4" fill="#1F1A18" />
                    <circle cx="70.2" cy="47.9" r="1.5" fill="#FFFFFF" />
                    <path d="M77.8 47.2 Q73.5 44.5 66.5 46.8" stroke={ink} strokeWidth="1.7" strokeLinecap="round" fill="none" />
                  </>
                ) : eyeStyle === 'sleepy_gentle' ? (
                  <>
                    {/* Gentle half-lidded serene eyes */}
                    <circle cx="48.5" cy="50" r="5" fill={spec.eyeLeftHex} stroke={ink} strokeWidth="1.1" />
                    <circle cx="48.5" cy="50.4" r="2.7" fill="#1F1A18" />
                    <circle cx="47.2" cy="49.2" r="1.4" fill="#FFFFFF" />
                    <path d="M42.8 48.2 Q48.5 45.2 54.2 48.2 L54.2 45.2 L42.8 45.2 Z" fill={spec.baseHex} />
                    <path d="M43 48.2 Q48.5 46.5 54 48.2" stroke={ink} strokeWidth="1.8" strokeLinecap="round" fill="none" />

                    <circle cx="71.5" cy="50" r="5" fill={spec.eyeRightHex} stroke={ink} strokeWidth="1.1" />
                    <circle cx="71.5" cy="50.4" r="2.7" fill="#1F1A18" />
                    <circle cx="70.2" cy="49.2" r="1.4" fill="#FFFFFF" />
                    <path d="M65.8 48.2 Q71.5 45.2 77.2 48.2 L77.2 45.2 L65.8 45.2 Z" fill={spec.baseHex} />
                    <path d="M66 48.2 Q71.5 46.5 77 48.2" stroke={ink} strokeWidth="1.8" strokeLinecap="round" fill="none" />
                  </>
                ) : eyeStyle === 'wide_kitten' ? (
                  <>
                    {/* Extra-big glossy kitten eyes */}
                    <circle cx="48.2" cy="49.4" r="6.0" fill={spec.eyeLeftHex} stroke={ink} strokeWidth="1.2" />
                    <circle cx="48.2" cy="49.6" r="4.0" fill="#1F1A18" />
                    <circle cx="46.3" cy="47.1" r="2.3" fill="#FFFFFF" />
                    <circle cx="50.3" cy="51.6" r="1.2" fill="#FFFFFF" opacity="0.95" />

                    <circle cx="71.8" cy="49.4" r="6.0" fill={spec.eyeRightHex} stroke={ink} strokeWidth="1.2" />
                    <circle cx="71.8" cy="49.6" r="4.0" fill="#1F1A18" />
                    <circle cx="69.9" cy="47.1" r="2.3" fill="#FFFFFF" />
                    <circle cx="73.9" cy="51.6" r="1.2" fill="#FFFFFF" opacity="0.95" />
                  </>
                ) : eyeStyle === 'starry' ? (
                  <>
                    {/* Bright starry-sparkle eyes */}
                    <circle cx="48.5" cy="49.5" r="5.4" fill={spec.eyeLeftHex} stroke={ink} strokeWidth="1.1" />
                    <circle cx="48.5" cy="49.8" r="3.3" fill="#1F1A18" />
                    <path d="M47 46 L47.6 47.4 L49 48 L47.6 48.6 L47 50 L46.4 48.6 L45 48 L46.4 47.4 Z" fill="#FFFFFF" />
                    <circle cx="50.5" cy="51.5" r="1.0" fill="#FFF7C2" />

                    <circle cx="71.5" cy="49.5" r="5.4" fill={spec.eyeRightHex} stroke={ink} strokeWidth="1.1" />
                    <circle cx="71.5" cy="49.8" r="3.3" fill="#1F1A18" />
                    <path d="M70 46 L70.6 47.4 L72 48 L70.6 48.6 L70 50 L69.4 48.6 L68 48 L69.4 47.4 Z" fill="#FFFFFF" />
                    <circle cx="73.5" cy="51.5" r="1.0" fill="#FFF7C2" />
                  </>
                ) : (
                  <>
                    {/* Classic round sparkle eyes */}
                    <circle
                      cx="48.5"
                      cy="49.5"
                      r={stage === 1 ? 5.6 : 5.1}
                      fill={spec.eyeLeftHex}
                      stroke={ink}
                      strokeWidth="1.1"
                    />
                    <circle cx="48.5" cy="49.8" r={stage === 1 ? 3.4 : 3.0} fill="#1F1A18" />
                    <circle cx="46.8" cy="47.4" r="2.0" fill="#FFFFFF" />
                    <circle cx="50.4" cy="51.4" r="1.0" fill="#FFFFFF" opacity="0.9" />
                    <path d="M43 47.5 Q45.5 44.8 49.5 44.5" stroke={ink} strokeWidth="1.4" strokeLinecap="round" fill="none" />

                    <circle
                      cx="71.5"
                      cy="49.5"
                      r={stage === 1 ? 5.6 : 5.1}
                      fill={spec.eyeRightHex}
                      stroke={ink}
                      strokeWidth="1.1"
                    />
                    <circle cx="71.5" cy="49.8" r={stage === 1 ? 3.4 : 3.0} fill="#1F1A18" />
                    <circle cx="69.8" cy="47.4" r="2.0" fill="#FFFFFF" />
                    <circle cx="73.4" cy="51.4" r="1.0" fill="#FFFFFF" opacity="0.9" />
                    <path d="M77 47.5 Q74.5 44.8 70.5 44.5" stroke={ink} strokeWidth="1.4" strokeLinecap="round" fill="none" />
                  </>
                )}

                {/* Eyebrow dots detail */}
                {faceDetail === 'eyebrow_dots' && !thin && (
                  <>
                    <ellipse cx="48.5" cy="41.8" rx="2.4" ry="1.3" fill={detailMarkColor} opacity="0.88" />
                    <ellipse cx="71.5" cy="41.8" rx="2.4" ry="1.3" fill={detailMarkColor} opacity="0.88" />
                  </>
                )}

                {/* Pleading worried brows & tiny tear shimmer when thin/hungry */}
                {thin && (
                  <>
                    <path d="M44 43.2 L51.5 41.2" stroke={isDarkFace ? '#FFFDF8' : ink} strokeWidth="1.6" strokeLinecap="round" />
                    <path d="M76 43.2 L68.5 41.2" stroke={isDarkFace ? '#FFFDF8' : ink} strokeWidth="1.6" strokeLinecap="round" />
                    <ellipse cx="45.2" cy="53.5" rx="1.4" ry="1.9" fill="#8CD2FA" opacity="0.9" />
                    <ellipse cx="74.8" cy="53.5" rx="1.4" ry="1.9" fill="#8CD2FA" opacity="0.9" />
                  </>
                )}
              </g>
            )}

            {/* Soft Radial Blush Cheeks */}
            {!thin && (
              <>
                <ellipse cx="39.5" cy="56" rx={effectiveChubby ? 6.2 : 5} ry={effectiveChubby ? 3.6 : 2.9} fill={`url(#cheek-grad-${uid})`} />
                <ellipse cx="80.5" cy="56" rx={effectiveChubby ? 6.2 : 5} ry={effectiveChubby ? 3.6 : 2.9} fill={`url(#cheek-grad-${uid})`} />
              </>
            )}

            {/* Cute Freckles or Beauty Mark */}
            {faceDetail === 'freckles' && (
              <g fill={ink} opacity="0.45">
                <circle cx="40.5" cy="55.5" r="0.85" />
                <circle cx="43.5" cy="56.8" r="0.85" />
                <circle cx="42" cy="58.4" r="0.8" />
                <circle cx="79.5" cy="55.5" r="0.85" />
                <circle cx="76.5" cy="56.8" r="0.85" />
                <circle cx="78" cy="58.4" r="0.8" />
              </g>
            )}
            {faceDetail === 'beauty_mark' && (
              <circle cx="73.5" cy="57.2" r="1.25" fill={isDarkFace ? '#FFFDF8' : ink} opacity="0.72" />
            )}

            {/* Cute 3D Little Nose */}
            <path
              d="M57.6 54.4 Q60 53.5 62.4 54.4 L60 57.4 Z"
              fill={spec.noseHex}
              stroke={ink}
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <circle cx="59.4" cy="55" r="0.65" fill="#FFFFFF" opacity="0.7" />

            {/* Expressive Mouth with 3 Distinct Individual Variations */}
            {isEating ? (
              <ellipse cx="60" cy="61" rx="3.4" ry="2.8" fill="#E66C80" stroke={ink} strokeWidth="1.5" />
            ) : thin ? (
              <path
                d="M55.8 61.5 Q60 58.2 64.2 61.5"
                stroke={ink}
                strokeWidth="1.8"
                strokeLinecap="round"
                fill="none"
              />
            ) : isGrooming ? (
              <>
                <path
                  d="M54.5 59.5 Q57.2 62.5 60 59.2 Q62.8 62.5 65.5 59.5"
                  stroke={ink}
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  fill="none"
                />
                <path d="M61.5 60.5 Q64.5 65.5 66.8 61.5" fill="#F37B92" stroke={ink} strokeWidth="1.2" />
              </>
            ) : mouthStyle === 'tiny_smile' ? (
              <path
                d="M55.8 59.5 Q60 63.2 64.2 59.5"
                stroke={ink}
                strokeWidth="1.8"
                strokeLinecap="round"
                fill="none"
              />
            ) : mouthStyle === 'cat_fang' ? (
              <>
                <path
                  d="M54.5 59.3 Q57.2 62.5 60 59.1 Q62.8 62.5 65.5 59.3"
                  stroke={ink}
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  fill="none"
                />
                <polygon
                  points="62.2,60.7 64.1,60.4 63.2,63.2"
                  fill="#FFFFFF"
                  stroke={ink}
                  strokeWidth="0.9"
                  strokeLinejoin="round"
                />
              </>
            ) : (
              <>
                <path
                  d="M54.5 59.3 Q57.2 62.5 60 59.1 Q62.8 62.5 65.5 59.3"
                  stroke={ink}
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  fill="none"
                />
                {isHappy && (
                  <path d="M58.3 61 Q60 63.6 61.7 61" fill="#F48A9E" stroke={ink} strokeWidth="1" />
                )}
              </>
            )}

            {/* Delicate Whiskers */}
            <g stroke={ink} strokeWidth="1.3" strokeLinecap="round" opacity="0.58">
              <line x1="27" y1="50.5" x2="36.5" y2="52.5" />
              <line x1="26.5" y1="55.5" x2="36.5" y2="55.8" />
              <line x1="93" y1="50.5" x2="83.5" y2="52.5" />
              <line x1="93.5" y1="55.5" x2="83.5" y2="55.8" />
            </g>
          </g>
        </g>

        {/* Eating Food Bowl */}
        {isEating && (
          <g transform="translate(60, 102.5)">
            <path
              d="M-14 0 H14 L17 9 H-17 Z"
              fill={spec.collarHex}
              stroke={ink}
              strokeWidth="1.9"
              strokeLinejoin="round"
            />
            <ellipse cx="0" cy="0" rx="13" ry="3.2" fill="#F4C776" stroke={ink} strokeWidth="1.5" />
          </g>
        )}
      </g>

      {/* Sleeping Zzz bubble */}
      {isSleeping && (
        <g className="cat-anim-zzz">
          <text x="86" y="34" fontSize="13" fontWeight="700" fill="#5E6B63">
            z
          </text>
          <text x="95" y="23" fontSize="16" fontWeight="700" fill="#2F6B4F">
            Z
          </text>
        </g>
      )}

      {/* Floating Hearts when happy/petted/eating/playing */}
      {(isHappy || isEating || isPlaying) && !thin && (
        <g className="cat-anim-heart">
          <path
            d="M95 30 C95 26 90 25 89 29 C88 25 83 26 83 30 C83 35 89 39 89 39 C89 39 95 35 95 30 Z"
            fill="#E66983"
          />
          <path
            d="M28 24 C28 21 24 20 23 23 C22 20 18 21 18 24 C18 28 23 31 23 31 C23 31 28 28 28 24 Z"
            fill="#F494A6"
          />
        </g>
      )}

      {/* Hungry Thought Bubble when hungry / thin */}
      {isHungry && !isEating && (
        <g transform="translate(84, 11)">
          <circle cx="0" cy="18" r="2.5" fill="#FFFDF8" stroke={ink} strokeWidth="1.5" />
          <rect
            x="3"
            y="0"
            width="26"
            height="17"
            rx="8.5"
            fill={thin ? '#FFF0F2' : '#FFFDF8'}
            stroke={thin ? '#C44D6D' : ink}
            strokeWidth="1.6"
          />
          <path d="M10 8.5 C13 5.5 17.5 5.5 20.5 8.5 C17.5 11.5 13 11.5 10 8.5 Z M20.5 8.5 L24 5.5 V11.5 Z" fill="#EC8F47" />
        </g>
      )}
    </svg>
  );
};
