import React, { useId } from 'react';
import { CAT_COATS, SECRET_CAT_MAP } from '../data/dimensions';
import type { CatCoat, CatStage, SecretCatId } from '../types/journal';

export type CatAnimState =
  | 'idle'
  | 'eating'
  | 'happy'
  | 'hungry'
  | 'sleeping'
  | 'sleepingCurled'
  | 'sleepingBellyUp'
  | 'scratching'
  | 'scratchingEar'
  | 'jumping'
  | 'grooming'
  | 'lickingBody'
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
  /** Optional Secret Cat archetype for bespoke magical illustration */
  secretId?: SecretCatId;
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
  brown_tabby: [
    {
      baseHex: '#BA8B5C',
      shadeHex: '#9E7044',
      patchHex: '#5E3E22',
      patch2Hex: '#F5E7D3',
      bellyHex: '#F6E9D6',
      innerEarHex: '#E9A8B0',
      noseHex: '#B66B63',
      eyeLeftHex: '#5B9248',
      eyeRightHex: '#5B9248',
      collarHex: '#C26D27',
      marking: 'tabby_stripes',
      accessory: 'bowtie',
      earStyle: 'perky',
      tailTipHex: '#4E331B',
    },
    {
      baseHex: '#C89B6E',
      shadeHex: '#AE7E52',
      patchHex: '#6E492A',
      patch2Hex: '#FFF5E6',
      bellyHex: '#FFF4E4',
      innerEarHex: '#F0B2BA',
      noseHex: '#C87B70',
      eyeLeftHex: '#C8922A',
      eyeRightHex: '#C8922A',
      collarHex: '#2F6B4F',
      marking: 'tabby_stripes',
      accessory: 'bell',
      earStyle: 'tufted',
      tailTipHex: '#5C3C20',
    },
  ],
  scottish_fold: [
    {
      baseHex: '#BDC7D1',
      shadeHex: '#A2B0BD',
      patchHex: '#7A8999',
      patch2Hex: '#F2F5F8',
      bellyHex: '#EEF2F6',
      innerEarHex: '#F2BAC5',
      noseHex: '#8C959E',
      eyeLeftHex: '#E09F2D',
      eyeRightHex: '#E09F2D',
      collarHex: '#C26D27',
      marking: 'classic',
      accessory: 'bell',
      earStyle: 'folded',
      tailTipHex: '#7A8999',
    },
    {
      baseHex: '#CED5DC',
      shadeHex: '#B2BCC7',
      patchHex: '#7E8A98',
      patch2Hex: '#FFFFFF',
      bellyHex: '#F7F9FB',
      innerEarHex: '#F4C0CA',
      noseHex: '#D88D9B',
      eyeLeftHex: '#D99326',
      eyeRightHex: '#D99326',
      collarHex: '#35699E',
      marking: 'tabby_stripes',
      accessory: 'bowtie',
      earStyle: 'folded',
      tailTipHex: '#7E8A98',
    },
  ],
  ragdoll: [
    {
      baseHex: '#FAF7F2',
      shadeHex: '#EAE3D9',
      patchHex: '#7A8797',
      patch2Hex: '#FFFFFF',
      bellyHex: '#FFFFFF',
      innerEarHex: '#E8B6C0',
      noseHex: '#6E7987',
      eyeLeftHex: '#3B91D6',
      eyeRightHex: '#3B91D6',
      collarHex: '#C44D6D',
      marking: 'pointed',
      accessory: 'ribbon',
      earStyle: 'tufted',
      tailTipHex: '#7A8797',
    },
    {
      baseHex: '#FCF9F4',
      shadeHex: '#EDE5DA',
      patchHex: '#745B4C',
      patch2Hex: '#FFFFFF',
      bellyHex: '#FFFFFF',
      innerEarHex: '#F0BCC6',
      noseHex: '#E59AA8',
      eyeLeftHex: '#499CE0',
      eyeRightHex: '#499CE0',
      collarHex: '#E07A9B',
      marking: 'bicolor_mask',
      accessory: 'flower',
      earStyle: 'wide_round',
      tailTipHex: '#745B4C',
    },
  ],
  birman: [
    {
      baseHex: '#FCF6EA',
      shadeHex: '#ECE2CE',
      patchHex: '#C9935B',
      patch2Hex: '#FFFFFF',
      bellyHex: '#FFFDF8',
      innerEarHex: '#F2B8B8',
      noseHex: '#B87C4B',
      eyeLeftHex: '#3D8FD4',
      eyeRightHex: '#3D8FD4',
      collarHex: '#C44D6D',
      marking: 'pointed',
      accessory: 'flower',
      earStyle: 'tufted',
      tailTipHex: '#C9935B',
    },
    {
      baseHex: '#FAF3E6',
      shadeHex: '#EAE0CD',
      patchHex: '#B68052',
      patch2Hex: '#FFFFFF',
      bellyHex: '#FFFFFF',
      innerEarHex: '#EFAFB6',
      noseHex: '#9E6942',
      eyeLeftHex: '#4FA0E0',
      eyeRightHex: '#4FA0E0',
      collarHex: '#8459B0',
      marking: 'pointed',
      accessory: 'bell',
      earStyle: 'perky',
      tailTipHex: '#B68052',
    },
  ],
  bombay: [
    {
      baseHex: '#25262E',
      shadeHex: '#17181E',
      patchHex: '#353742',
      patch2Hex: '#14151A',
      bellyHex: '#2D2F38',
      innerEarHex: '#59505C',
      noseHex: '#18181D',
      eyeLeftHex: '#F4B92E',
      eyeRightHex: '#F4B92E',
      collarHex: '#D9822B',
      marking: 'classic',
      accessory: 'star',
      earStyle: 'perky',
      tailTipHex: '#17181E',
    },
    {
      baseHex: '#2A2930',
      shadeHex: '#1B1A20',
      patchHex: '#3B3942',
      patch2Hex: '#16151B',
      bellyHex: '#32303A',
      innerEarHex: '#635664',
      noseHex: '#1D1B22',
      eyeLeftHex: '#F7C644',
      eyeRightHex: '#F7C644',
      collarHex: '#C44D6D',
      marking: 'classic',
      accessory: 'bell',
      earStyle: 'wide_round',
      tailTipHex: '#1B1A20',
    },
  ],
  russian_blue: [
    {
      baseHex: '#738699',
      shadeHex: '#5B6E82',
      patchHex: '#4D6073',
      patch2Hex: '#B4C4D4',
      bellyHex: '#97AABF',
      innerEarHex: '#CE9DAA',
      noseHex: '#485564',
      eyeLeftHex: '#3EB472',
      eyeRightHex: '#3EB472',
      collarHex: '#35699E',
      marking: 'classic',
      accessory: 'star',
      earStyle: 'perky',
      tailTipHex: '#5B6E82',
    },
    {
      baseHex: '#8092A6',
      shadeHex: '#677B8F',
      patchHex: '#586B80',
      patch2Hex: '#C5D3E2',
      bellyHex: '#A5B6C9',
      innerEarHex: '#D7A8B5',
      noseHex: '#516070',
      eyeLeftHex: '#48C27C',
      eyeRightHex: '#48C27C',
      collarHex: '#7B4FA3',
      marking: 'classic',
      accessory: 'ribbon',
      earStyle: 'tufted',
      tailTipHex: '#677B8F',
    },
  ],
  bengal: [
    {
      baseHex: '#E8AC54',
      shadeHex: '#D1913A',
      patchHex: '#6B3E1A',
      patch2Hex: '#FFF2D6',
      bellyHex: '#FFF4DC',
      innerEarHex: '#F0AEBA',
      noseHex: '#C96B5C',
      eyeLeftHex: '#4B9658',
      eyeRightHex: '#4B9658',
      collarHex: '#2F6B4F',
      marking: 'spotted',
      accessory: 'bandana',
      earStyle: 'perky',
      tailTipHex: '#4D2C12',
    },
    {
      baseHex: '#DF9B43',
      shadeHex: '#C7802B',
      patchHex: '#593214',
      patch2Hex: '#FCEBD0',
      bellyHex: '#FDF0DA',
      innerEarHex: '#EDA6B3',
      noseHex: '#B85D4E',
      eyeLeftHex: '#D69B24',
      eyeRightHex: '#D69B24',
      collarHex: '#35699E',
      marking: 'spotted',
      accessory: 'leaf',
      earStyle: 'tufted',
      tailTipHex: '#46260E',
    },
  ],
  cow_cat: [
    {
      baseHex: '#FFFFFF',
      shadeHex: '#ECEEF1',
      patchHex: '#2A2C32',
      patch2Hex: '#444852',
      bellyHex: '#FFFFFF',
      innerEarHex: '#F8BAC6',
      noseHex: '#F192A5',
      eyeLeftHex: '#4E8C58',
      eyeRightHex: '#4E8C58',
      collarHex: '#D19A15',
      marking: 'cow_spots',
      accessory: 'bandana',
      earStyle: 'perky',
      tailTipHex: '#2A2C32',
    },
    {
      baseHex: '#FCFDFE',
      shadeHex: '#E8ECEF',
      patchHex: '#23252A',
      patch2Hex: '#3C3F47',
      bellyHex: '#FFFFFF',
      innerEarHex: '#F7B4C2',
      noseHex: '#2E3036',
      eyeLeftHex: '#D89B2E',
      eyeRightHex: '#D89B2E',
      collarHex: '#C44D6D',
      marking: 'cow_spots',
      accessory: 'bell',
      earStyle: 'wide_round',
      tailTipHex: '#FFFFFF',
    },
  ],
  abyssinian: [
    {
      baseHex: '#CE6F3E',
      shadeHex: '#B2572B',
      patchHex: '#843819',
      patch2Hex: '#FADFC2',
      bellyHex: '#F7D8B6',
      innerEarHex: '#F2A7A2',
      noseHex: '#B55543',
      eyeLeftHex: '#5C994C',
      eyeRightHex: '#5C994C',
      collarHex: '#2F6B4F',
      marking: 'classic',
      accessory: 'leaf',
      earStyle: 'tufted',
      tailTipHex: '#6E2D12',
    },
    {
      baseHex: '#D97E4A',
      shadeHex: '#BD6433',
      patchHex: '#94431F',
      patch2Hex: '#FDE7CF',
      bellyHex: '#FCE2C6',
      innerEarHex: '#F5B0AB',
      noseHex: '#C4604E',
      eyeLeftHex: '#D69924',
      eyeRightHex: '#D69924',
      collarHex: '#35699E',
      marking: 'socks_bib',
      accessory: 'scarf',
      earStyle: 'perky',
      tailTipHex: '#7A3516',
    },
  ],
  turkish_angora: [
    {
      baseHex: '#FFFFFF',
      shadeHex: '#EEF2F6',
      patchHex: '#E6ECF2',
      patch2Hex: '#F7C2CE',
      bellyHex: '#FFFFFF',
      innerEarHex: '#F9C0CD',
      noseHex: '#F598AA',
      eyeLeftHex: '#4EA2D9',
      eyeRightHex: '#4EA2D9',
      collarHex: '#D19A15',
      marking: 'classic',
      accessory: 'ribbon',
      earStyle: 'tufted',
      tailTipHex: '#FFFFFF',
    },
    {
      baseHex: '#FFFDFB',
      shadeHex: '#F0ECE7',
      patchHex: '#EAE4DC',
      patch2Hex: '#F7C2CE',
      bellyHex: '#FFFFFF',
      innerEarHex: '#FAC2CE',
      noseHex: '#F394A7',
      eyeLeftHex: '#499AD4',
      eyeRightHex: '#E0A134',
      collarHex: '#2F6B4F',
      marking: 'classic',
      accessory: 'flower',
      earStyle: 'perky',
      tailTipHex: '#FFFDFB',
    },
  ],
  havana_brown: [
    {
      baseHex: '#734A35',
      shadeHex: '#593624',
      patchHex: '#45281A',
      patch2Hex: '#C9A892',
      bellyHex: '#9A6F57',
      innerEarHex: '#B87C7A',
      noseHex: '#4A2B1D',
      eyeLeftHex: '#77B542',
      eyeRightHex: '#77B542',
      collarHex: '#2F6B4F',
      marking: 'classic',
      accessory: 'scarf',
      earStyle: 'perky',
      tailTipHex: '#45281A',
    },
    {
      baseHex: '#80553E',
      shadeHex: '#633F2C',
      patchHex: '#4E2E1F',
      patch2Hex: '#D8BBA6',
      bellyHex: '#A67A62',
      innerEarHex: '#C48A86',
      noseHex: '#543222',
      eyeLeftHex: '#86C24E',
      eyeRightHex: '#86C24E',
      collarHex: '#D9822B',
      marking: 'socks_bib',
      accessory: 'bell',
      earStyle: 'wide_round',
      tailTipHex: '#4E2E1F',
    },
  ],
  tortoiseshell: [
    {
      baseHex: '#3B302D',
      shadeHex: '#29211F',
      patchHex: '#E07F2F',
      patch2Hex: '#F5C467',
      bellyHex: '#5A453A',
      innerEarHex: '#DC9A9A',
      noseHex: '#342724',
      eyeLeftHex: '#E0A12C',
      eyeRightHex: '#E0A12C',
      collarHex: '#2F6B4F',
      marking: 'tortie_marbled',
      accessory: 'flower',
      earStyle: 'perky',
      tailTipHex: '#E07F2F',
    },
    {
      baseHex: '#322928',
      shadeHex: '#221B1A',
      patchHex: '#D46E24',
      patch2Hex: '#F2B857',
      bellyHex: '#4F3D34',
      innerEarHex: '#D69294',
      noseHex: '#D48A7E',
      eyeLeftHex: '#62A358',
      eyeRightHex: '#62A358',
      collarHex: '#C44D6D',
      marking: 'tortie_marbled',
      accessory: 'leaf',
      earStyle: 'tufted',
      tailTipHex: '#F2B857',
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
  secretId,
  variantSeed,
  size = 120,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const safeCoat: CatCoat = coat in CAT_COATS ? coat : 'calico';
  const meta = CAT_COATS[safeCoat];
  const variants = COAT_VARIANTS[safeCoat] || COAT_VARIANTS.calico;
  const seedKey = variantSeed || safeCoat;
  const seedHash = hashSeed(seedKey);
  const spec = variants[seedHash % variants.length];

  // Independent facial & morphological traits derived from secondary hashes so every cat looks unmistakably individual
  const eyeStyle = EYE_STYLES[hashSeed(`${seedKey}:eye`) % EYE_STYLES.length];
  const faceDetail = FACE_DETAILS[hashSeed(`${seedKey}:face`) % FACE_DETAILS.length];
  const hairStyle: HairStyle =
    safeCoat === 'ragdoll' || safeCoat === 'birman' || safeCoat === 'turkish_angora'
      ? 'fluffy_mane'
      : HAIR_STYLES[hashSeed(`${seedKey}:hair`) % HAIR_STYLES.length];
  const tailStyle: TailStyle =
    safeCoat === 'turkish_angora' || safeCoat === 'ragdoll'
      ? 'fluffy_squirrel'
      : safeCoat === 'brown_tabby' || safeCoat === 'bengal'
      ? 'long_striped'
      : TAIL_STYLES[hashSeed(`${seedKey}:tail`) % TAIL_STYLES.length];
  const mouthStyle = MOUTH_STYLES[hashSeed(`${seedKey}:mouth`) % MOUTH_STYLES.length];

  const ink = '#362B26';

  if (locked && secretId) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 120 120"
        fill="none"
        className={`select-none overflow-hidden shrink-0 ${className}`}
        aria-label="แมวซีเคร็ตปริศนา (ยังไม่ปลดล็อค)"
      >
        <defs>
          <radialGradient id={`secret-lock-glow-${uid}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#E6B84C" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#1B212C" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="60" cy="60" r="52" fill={`url(#secret-lock-glow-${uid})`} />
        <ellipse cx="60" cy="108" rx="25" ry="5" fill="#0F141A" opacity="0.22" />
        <g className="cat-anim-breathe">
          <path
            d="M80 92 C96 92, 105 76, 98 64 C94 57, 87 62, 90 69 C92 75, 88 83, 79 84 Z"
            fill="#1D222D"
            stroke="#59637A"
            strokeWidth="1.8"
          />
          <ellipse cx="60" cy="84" rx="24.5" ry="20.5" fill="#1A1F29" stroke="#59637A" strokeWidth="2" />
          <path d="M36 45 L34 20 Q34 16 39 19 L53 33 Z" fill="#1A1F29" stroke="#59637A" strokeWidth="2" strokeLinejoin="round" />
          <path d="M84 45 L86 20 Q86 16 81 19 L67 33 Z" fill="#1A1F29" stroke="#59637A" strokeWidth="2" strokeLinejoin="round" />
          <ellipse cx="60" cy="53" rx="26" ry="22" fill="#212735" stroke="#6B7591" strokeWidth="2" />
          <text
            x="60"
            y="62"
            textAnchor="middle"
            fontSize="26"
            fontWeight="800"
            fill="#F3CA62"
          >
            ?
          </text>
          <path
            d="M23 29 L24.8 33.2 L29 35 L24.8 36.8 L23 41 L21.2 36.8 L17 35 L21.2 33.2 Z"
            fill="#F3CA62"
            opacity="0.88"
          />
          <path
            d="M97 24 L98.4 27.6 L102 29 L98.4 30.4 L97 34 L95.6 30.4 L92 29 L95.6 27.6 Z"
            fill="#B794F6"
            opacity="0.85"
          />
        </g>
      </svg>
    );
  }

  if (secretId && !locked) {
    const sMeta = SECRET_CAT_MAP[secretId];
    const isSecretJumping = animState === 'jumping';
    const isSecretScratchingEar = animState === 'scratchingEar';
    const isSecretScratching = animState === 'scratching';
    const isHappyAnim =
      animState === 'happy' ||
      animState === 'eating' ||
      animState === 'playing' ||
      isSecretJumping ||
      isSecretScratchingEar;
    const secretBodyAnim =
      animState === 'eating'
        ? 'cat-anim-eat'
        : isSecretJumping
        ? 'cat-anim-jump'
        : animState === 'walking'
        ? 'cat-anim-walk'
        : animState === 'playing'
        ? 'cat-anim-play'
        : 'cat-anim-breathe';

    const coatFill =
      secretId === 'secret_harmony'
        ? `url(#harmony-grad-${uid})`
        : secretId === 'secret_phoenix'
        ? `url(#phoenix-grad-${uid})`
        : secretId === 'secret_mystic'
        ? `url(#mystic-grad-${uid})`
        : secretId === 'secret_maneki'
        ? '#FFFDF9'
        : secretId === 'secret_harmony_twins'
        ? '#FBF4E9'
        : secretId === 'secret_cozy_homemaker'
        ? '#E7B98A'
        : secretId === 'secret_active_buddy'
        ? '#D7EAF7'
        : `url(#shadow-grad-${uid})`;

    const bellyFill =
      secretId === 'secret_harmony'
        ? '#FFFDFB'
        : secretId === 'secret_phoenix'
        ? '#FFF1C7'
        : secretId === 'secret_mystic'
        ? '#453A6E'
        : secretId === 'secret_maneki'
        ? '#FFFFFF'
        : secretId === 'secret_harmony_twins'
        ? '#FFFDF9'
        : secretId === 'secret_cozy_homemaker'
        ? '#FFF4E4'
        : secretId === 'secret_active_buddy'
        ? '#FFFFFF'
        : '#2D3040';

    const eyeColor =
      secretId === 'secret_harmony'
        ? '#7E57C2'
        : secretId === 'secret_phoenix'
        ? '#FF9F1C'
        : secretId === 'secret_mystic'
        ? '#C79BFF'
        : secretId === 'secret_maneki'
        ? '#3E2E26'
        : secretId === 'secret_harmony_twins'
        ? '#4F8F5F'
        : secretId === 'secret_cozy_homemaker'
        ? '#7A4C32'
        : secretId === 'secret_active_buddy'
        ? '#2F76AD'
        : '#F7C948';

    const earInner =
      secretId === 'secret_mystic'
        ? '#8D6FD1'
        : secretId === 'secret_shadow'
        ? '#4C485F'
        : secretId === 'secret_phoenix'
        ? '#FFD166'
        : secretId === 'secret_harmony_twins'
        ? '#F6B4C4'
        : secretId === 'secret_cozy_homemaker'
        ? '#F5C4B4'
        : secretId === 'secret_active_buddy'
        ? '#F7C5D2'
        : '#F8B6C8';

    const outlineInk =
      secretId === 'secret_shadow' || secretId === 'secret_mystic' ? '#171522' : ink;
    const whiskerStroke =
      secretId === 'secret_shadow' || secretId === 'secret_mystic' ? '#D6CEF5' : ink;
    const closedEyeInk =
      secretId === 'secret_shadow' || secretId === 'secret_mystic' ? '#FFF6D8' : outlineInk;

    // Secret Cat Curled Donut Nap or Belly-Up Nap
    if (animState === 'sleepingCurled' || animState === 'sleepingBellyUp') {
      const isBellyUp = animState === 'sleepingBellyUp';
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 120 120"
          fill="none"
          className={`select-none overflow-hidden shrink-0 ${className}`}
          aria-label={`${sMeta.breedTh} (${isBellyUp ? 'นอนหงายท้อง' : 'นอนตัวกลม'})`}
        >
          <defs>
            <linearGradient id={`harmony-grad-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFD1DC" />
              <stop offset="28%" stopColor="#FFF0B8" />
              <stop offset="56%" stopColor="#C3F2DC" />
              <stop offset="82%" stopColor="#C7E0FF" />
              <stop offset="100%" stopColor="#E1C6FF" />
            </linearGradient>
            <linearGradient id={`phoenix-grad-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FF9248" />
              <stop offset="55%" stopColor="#E85A33" />
              <stop offset="100%" stopColor="#C43B2B" />
            </linearGradient>
            <linearGradient id={`mystic-grad-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3B315E" />
              <stop offset="100%" stopColor="#241D3F" />
            </linearGradient>
            <linearGradient id={`shadow-grad-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2A2B36" />
              <stop offset="100%" stopColor="#16171E" />
            </linearGradient>
            <radialGradient id={`secret-aura-${uid}`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={sMeta.accentHex} stopOpacity="0.24" />
              <stop offset="100%" stopColor={sMeta.accentHex} stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="60" cy="68" r="46" fill={`url(#secret-aura-${uid})`} />
          <ellipse cx="60" cy="106" rx="38" ry="6" fill="currentColor" className="text-black/12 dark:text-white/10" />
          <g className="cat-anim-nap-breathe">
            {isBellyUp ? (
              <g>
                {/* Relaxed tail curled out to right */}
                <path
                  d="M90 92 C104 94, 111 82, 102 74 C96 70, 91 77, 94 82 C95 85, 92 87, 87 86 Z"
                  fill={secretId === 'secret_maneki' ? '#F08E42' : coatFill}
                  stroke={outlineInk}
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
                {/* Elongated belly-up loaf body */}
                <ellipse cx="66" cy="86" rx="30" ry="18" fill={coatFill} stroke={outlineInk} strokeWidth="2.3" />
                {/* Soft exposed tummy facing up */}
                <ellipse cx="68" cy="83" rx="18" ry="11.5" fill={bellyFill} opacity="0.94" />
                {/* Head tilted comfortably to left */}
                <g transform="translate(35, 79) rotate(-14)">
                  <path d="M-14 -7 L-19 -20 Q-16 -23 -10 -18 L-3 -12 Z" fill={coatFill} stroke={outlineInk} strokeWidth="2.1" strokeLinejoin="round" />
                  <path d="M6 -11 L15 -22 Q19 -20 17 -12 L13 -4 Z" fill={coatFill} stroke={outlineInk} strokeWidth="2.1" strokeLinejoin="round" />
                  <ellipse cx="0" cy="0" rx="18.5" ry="15" fill={coatFill} stroke={outlineInk} strokeWidth="2.3" />
                  <path d="M-9 -1 Q-5.5 3 -2 -1" stroke={closedEyeInk} strokeWidth="2" strokeLinecap="round" fill="none" />
                  <path d="M3 -1 Q6.5 3 10 -1" stroke={closedEyeInk} strokeWidth="2" strokeLinecap="round" fill="none" />
                  <ellipse cx="-11" cy="3.5" rx="3.5" ry="2" fill="#FF8CA4" opacity="0.58" />
                  <ellipse cx="11" cy="3.5" rx="3.5" ry="2" fill="#FF8CA4" opacity="0.58" />
                  <polygon points="-1.8,2.5 1.8,2.5 0,4.8" fill="#F28FA2" />
                  <path d="M-3.5 6 Q0 8.5 3.5 6" stroke={closedEyeInk} strokeWidth="1.5" strokeLinecap="round" fill="none" />
                </g>
                {/* 4 adorable curled-up paws showing pink toe beans */}
                {[
                  { x: 52, y: 69, r: -18 },
                  { x: 64, y: 67, r: 12 },
                  { x: 80, y: 68, r: -12 },
                  { x: 91, y: 72, r: 20 },
                ].map((p, i) => (
                  <g key={i} transform={`translate(${p.x}, ${p.y}) rotate(${p.r})`}>
                    <ellipse cx="0" cy="0" rx="5.4" ry="6.6" fill={secretId === 'secret_maneki' ? '#FFFDF9' : coatFill} stroke={outlineInk} strokeWidth="2" />
                    <circle cx="0" cy="0.5" r="1.8" fill="#F59FB0" />
                    <circle cx="-1.9" cy="-2.2" r="0.85" fill="#F59FB0" />
                    <circle cx="0.2" cy="-2.8" r="0.85" fill="#F59FB0" />
                    <circle cx="2.1" cy="-2" r="0.85" fill="#F59FB0" />
                  </g>
                ))}
              </g>
            ) : (
              <g>
                {/* Curled round ball body */}
                <ellipse cx="60" cy="84" rx="33" ry="22" fill={coatFill} stroke={outlineInk} strokeWidth="2.4" />
                <ellipse cx="64" cy="88" rx="18" ry="12" fill={bellyFill} opacity="0.5" />
                {/* Cozy tail wrapped snugly around front */}
                <path
                  d="M84 92 C98 86, 98 67, 81 66 C73 66, 70 73, 76 76 C84 80, 81 94, 62 99 C48 103, 39 99, 39 94"
                  fill={secretId === 'secret_maneki' ? '#F08E42' : coatFill}
                  stroke={outlineInk}
                  strokeWidth="2.3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {/* Head tucked snugly in center-left */}
                <g transform="translate(46, 75)">
                  <path d="M-15 -7 L-18 -22 Q-14 -25 -8 -18 L-3 -12 Z" fill={coatFill} stroke={outlineInk} strokeWidth="2.1" strokeLinejoin="round" />
                  <path d="M5 -12 L13 -22 Q18 -20 17 -12 L13 -5 Z" fill={coatFill} stroke={outlineInk} strokeWidth="2.1" strokeLinejoin="round" />
                  <path d="M-14 -10 L-15 -18 L-9 -14 Z" fill={earInner} />
                  <path d="M8 -13 L13 -18 L14 -10 Z" fill={earInner} />
                  <ellipse cx="0" cy="0" rx="19.5" ry="16" fill={coatFill} stroke={outlineInk} strokeWidth="2.3" />
                  <path d="M-10 0 Q-6 4 -2 0" stroke={closedEyeInk} strokeWidth="2.1" strokeLinecap="round" fill="none" />
                  <path d="M3 0 Q7 4 11 0" stroke={closedEyeInk} strokeWidth="2.1" strokeLinecap="round" fill="none" />
                  <ellipse cx="-11.5" cy="4.5" rx="3.5" ry="2" fill="#FF8CA4" opacity="0.58" />
                  <ellipse cx="11.5" cy="4.5" rx="3.5" ry="2" fill="#FF8CA4" opacity="0.58" />
                  <polygon points="-2,3 2,3 0,5.2" fill="#F28FA2" />
                  <path d="M-3.5 6.8 Q0 9 3.5 6.8" stroke={closedEyeInk} strokeWidth="1.5" strokeLinecap="round" fill="none" />
                </g>
                {/* Tiny tucked front paw under chin */}
                <ellipse cx="52" cy="94" rx="6.2" ry="4.2" fill={secretId === 'secret_maneki' ? '#FFFDF9' : coatFill} stroke={outlineInk} strokeWidth="2" />
              </g>
            )}
          </g>
          <g className="cat-anim-zzz">
            <text x="82" y="45" fontSize="13" fontWeight="700" fill="#5E6B63">z</text>
            <text x="92" y="34" fontSize="16" fontWeight="700" fill="#2F6B4F">Z</text>
          </g>
        </svg>
      );
    }

    // Secret Cat Licking Body Pose (เลียตัวแต่งขน)
    if (animState === 'lickingBody') {
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 120 120"
          fill="none"
          className={`select-none overflow-hidden shrink-0 ${className}`}
          aria-label={`${sMeta.breedTh} (เลียตัวแต่งขน)`}
        >
          <defs>
            <linearGradient id={`harmony-grad-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFD1DC" />
              <stop offset="28%" stopColor="#FFF0B8" />
              <stop offset="56%" stopColor="#C3F2DC" />
              <stop offset="82%" stopColor="#C7E0FF" />
              <stop offset="100%" stopColor="#E1C6FF" />
            </linearGradient>
            <linearGradient id={`phoenix-grad-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FF9248" />
              <stop offset="55%" stopColor="#E85A33" />
              <stop offset="100%" stopColor="#C43B2B" />
            </linearGradient>
            <linearGradient id={`mystic-grad-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3B315E" />
              <stop offset="100%" stopColor="#241D3F" />
            </linearGradient>
            <linearGradient id={`shadow-grad-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2A2B36" />
              <stop offset="100%" stopColor="#16171E" />
            </linearGradient>
            <radialGradient id={`secret-aura-${uid}`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={sMeta.accentHex} stopOpacity="0.24" />
              <stop offset="100%" stopColor={sMeta.accentHex} stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="60" cy="68" r="46" fill={`url(#secret-aura-${uid})`} />
          <ellipse cx="60" cy="106" rx="34" ry="5.8" fill="currentColor" className="text-black/12 dark:text-white/10" />

          {/* Plush tail curling smoothly around back-right */}
          <path
            d="M84 95 C100 91, 105 74, 93 68 C86 65, 82 72, 87 76 C93 81, 90 93, 76 98"
            fill={secretId === 'secret_maneki' ? '#F08E42' : coatFill}
            stroke={outlineInk}
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Plump seated hunched body being groomed */}
          <ellipse cx="64" cy="84" rx="25" ry="20" fill={coatFill} stroke={outlineInk} strokeWidth="2.4" />
          {/* Soft belly/flank highlight */}
          <ellipse cx="67" cy="87" rx="14" ry="11" fill={bellyFill} opacity="0.65" />
          {/* Tucked hind leg haunch */}
          <ellipse cx="77" cy="95" rx="11.5" ry="7.8" fill={coatFill} stroke={outlineInk} strokeWidth="2.2" />
          {/* Steady front paw planted on the ground */}
          <ellipse
            cx="45"
            cy="99"
            rx="6.6"
            ry="4.8"
            fill={secretId === 'secret_maneki' ? '#FFFDF9' : coatFill}
            stroke={outlineInk}
            strokeWidth="2.1"
          />
          <path d="M43 98 V101 M46.5 98 V101" stroke={outlineInk} strokeWidth="1.2" strokeLinecap="round" opacity="0.65" />

          {/* Animated grooming head leaning down toward flank */}
          <g className="cat-anim-lick-head">
            <g transform="translate(49, 60) rotate(24)">
              {/* Ears */}
              <path d="M-15 -7 L-19 -22 Q-14 -25 -8 -18 L-3 -12 Z" fill={coatFill} stroke={outlineInk} strokeWidth="2.1" strokeLinejoin="round" />
              <path d="M-14 -10 L-16 -18 L-10 -14 Z" fill={earInner} />
              <path d="M5 -12 L13 -22 Q18 -20 17 -12 L13 -4 Z" fill={coatFill} stroke={outlineInk} strokeWidth="2.1" strokeLinejoin="round" />
              <path d="M8 -13 L13 -18 L14 -10 Z" fill={earInner} />
              {/* Round head */}
              <ellipse cx="0" cy="0" rx="18.5" ry="15.2" fill={coatFill} stroke={outlineInk} strokeWidth="2.3" />
              {/* Content happy closed eyes */}
              <path d="M-9.5 -0.5 Q-6 3.5 -2.5 -0.5" stroke={closedEyeInk} strokeWidth="2.1" strokeLinecap="round" fill="none" />
              <path d="M2.5 -0.5 Q6 3.5 9.5 -0.5" stroke={closedEyeInk} strokeWidth="2.1" strokeLinecap="round" fill="none" />
              {/* Rosy cheeks */}
              <ellipse cx="-11" cy="4" rx="3.4" ry="2" fill="#FF8CA4" opacity="0.6" />
              <ellipse cx="11" cy="4" rx="3.4" ry="2" fill="#FF8CA4" opacity="0.6" />
              {/* Tiny nose & mouth */}
              <polygon points="-2,3 2,3 0,5.2" fill="#F28FA2" />
              <path d="M-3.4 6.4 Q0 8.2 3.4 6.4" stroke={closedEyeInk} strokeWidth="1.5" strokeLinecap="round" fill="none" />
              {/* Animated cute pink tongue licking side fur */}
              <g className="cat-anim-lick-tongue">
                <path
                  d="M-2.2 7.2 Q0 14.5 3.6 12.8 Q5.4 11.4 2.4 7.2 Z"
                  fill="#F78DA7"
                  stroke={outlineInk}
                  strokeWidth="1.2"
                  strokeLinejoin="round"
                />
                <line x1="0.4" y1="8.2" x2="1.2" y2="11.2" stroke="#D96584" strokeWidth="0.9" strokeLinecap="round" />
              </g>
            </g>
          </g>

          {/* Subtle grooming motion curves & sparkle over flank */}
          <g className="cat-anim-lick-sparkle">
            <path d="M72 60 Q76 57 80 60" stroke="#E09A5C" strokeWidth="1.6" strokeLinecap="round" fill="none" />
            <path d="M76 54 L77.3 56.7 L80 58 L77.3 59.3 L76 62 L74.7 59.3 L72 58 L74.7 56.7 Z" fill="#F5C35B" />
          </g>
        </svg>
      );
    }

    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 120 120"
        fill="none"
        className={`select-none overflow-hidden shrink-0 ${className}`}
        aria-label={sMeta.breedTh}
      >
        <defs>
          <linearGradient id={`harmony-grad-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFD1DC" />
            <stop offset="28%" stopColor="#FFF0B8" />
            <stop offset="56%" stopColor="#C3F2DC" />
            <stop offset="82%" stopColor="#C7E0FF" />
            <stop offset="100%" stopColor="#E1C6FF" />
          </linearGradient>
          <linearGradient id={`phoenix-grad-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FF9248" />
            <stop offset="55%" stopColor="#E85A33" />
            <stop offset="100%" stopColor="#C43B2B" />
          </linearGradient>
          <linearGradient id={`mystic-grad-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3B315E" />
            <stop offset="100%" stopColor="#241D3F" />
          </linearGradient>
          <linearGradient id={`shadow-grad-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2A2B36" />
            <stop offset="100%" stopColor="#16171E" />
          </linearGradient>
          <radialGradient id={`secret-aura-${uid}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={sMeta.accentHex} stopOpacity="0.28" />
            <stop offset="100%" stopColor={sMeta.accentHex} stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Magical Aura */}
        <circle cx="60" cy="60" r="52" fill={`url(#secret-aura-${uid})`} />

        {/* Ground Shadow */}
        <ellipse
          cx="60"
          cy="108"
          rx="27"
          ry="5"
          fill="currentColor"
          className={`text-black/12 dark:text-white/10 ${isSecretJumping ? 'cat-anim-jump-shadow' : ''}`}
        />

        <g className={secretBodyAnim}>
          {/* Phoenix Fiery Wings (behind body) */}
          {secretId === 'secret_phoenix' && (
            <g>
              <path
                d="M36 78 C15 68, 9 50, 21 44 C26 52, 31 54, 38 62 Z"
                fill="#FFAE42"
                stroke={outlineInk}
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <path
                d="M36 83 C18 79, 13 67, 23 61 C28 66, 32 69, 38 73 Z"
                fill="#FFE066"
                stroke={outlineInk}
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
              <path
                d="M84 78 C105 68, 111 50, 99 44 C94 52, 89 54, 82 62 Z"
                fill="#FFAE42"
                stroke={outlineInk}
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <path
                d="M84 83 C102 79, 107 67, 97 61 C92 66, 88 69, 82 73 Z"
                fill="#FFE066"
                stroke={outlineInk}
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
            </g>
          )}

          {/* Plush Tail */}
          <g className="cat-anim-tail">
            <path
              d="M80 92 C98 93, 110 73, 101 59 C96 51, 86 57, 90 67 C93 74, 89 83, 79 84 Z"
              fill={secretId === 'secret_maneki' ? '#F08E42' : coatFill}
              stroke={outlineInk}
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
            {secretId === 'secret_phoenix' && (
              <path
                d="M96 58 Q103 49 107 57 Q102 64 96 62 Z"
                fill="#FFE066"
                stroke={outlineInk}
                strokeWidth="1.4"
              />
            )}
            {secretId === 'secret_shadow' && (
              <circle cx="96.5" cy="61.5" r="3.5" fill="#F7C948" />
            )}
          </g>

          {/* Body */}
          <ellipse
            cx="60"
            cy="83"
            rx="26"
            ry="22"
            fill={coatFill}
            stroke={outlineInk}
            strokeWidth="2.4"
          />
          <ellipse cx="60" cy="89" rx="14" ry="13.5" fill={bellyFill} opacity="0.9" />

          {/* Special Collar / Charm */}
          {secretId === 'secret_maneki' ? (
            <g>
              {/* Lucky Red Collar + Gold Bell */}
              <path
                d="M40 66.5 Q60 75 80 66.5 Q80 72 60 78 Q40 72 40 66.5 Z"
                fill="#D9383A"
                stroke={outlineInk}
                strokeWidth="1.9"
              />
              <circle cx="60" cy="77.5" r="4.8" fill="#F7C948" stroke={outlineInk} strokeWidth="1.6" />
              <line x1="56.5" y1="77.5" x2="63.5" y2="77.5" stroke={outlineInk} strokeWidth="1.2" />
              {/* Gleaming Gold Koban Coin held on belly */}
              <ellipse cx="60" cy="92.5" rx="9" ry="11" fill="#F7C948" stroke="#996515" strokeWidth="1.8" />
              <ellipse cx="60" cy="92.5" rx="6.5" ry="8.2" fill="none" stroke="#FFF3B0" strokeWidth="1.1" />
              <text x="60" y="95.8" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#8C5308">
                ฿
              </text>
            </g>
          ) : secretId === 'secret_mystic' ? (
            <g>
              <path
                d="M40 66.5 Q60 74.5 80 66.5 Q80 71.5 60 77.5 Q40 71.5 40 66.5 Z"
                fill="#7B4FD6"
                stroke={outlineInk}
                strokeWidth="1.8"
              />
              {/* Crescent Moon Amulet */}
              <path
                d="M62.5 74.5 A4.5 4.5 0 1 0 62.5 82.5 A3.3 3.3 0 1 1 62.5 74.5 Z"
                fill="#F7D560"
                stroke={outlineInk}
                strokeWidth="1.1"
              />
            </g>
          ) : secretId === 'secret_shadow' ? (
            <g>
              <path
                d="M40 66.5 Q60 74.5 80 66.5 Q80 71.5 60 77.5 Q40 71.5 40 66.5 Z"
                fill="#C44D6D"
                stroke={outlineInk}
                strokeWidth="1.8"
              />
              <path
                d="M60 72.5 L61.7 76 L65.5 76.4 L62.7 79 L63.4 82.8 L60 81 L56.6 82.8 L57.3 79 L54.5 76.4 L58.3 76 Z"
                fill="#F7C948"
                stroke={outlineInk}
                strokeWidth="1.1"
              />
            </g>
          ) : secretId === 'secret_harmony_twins' ? (
            <g>
              {/* Soft Matcha & Blush Ribbon Collar with Twin Heart Charm */}
              <path
                d="M40 66.5 Q60 75 80 66.5 Q80 72 60 78 Q40 72 40 66.5 Z"
                fill="#76B882"
                stroke={outlineInk}
                strokeWidth="1.8"
              />
              <path
                d="M60 74.8 C58.2 72.4, 54.5 73.2, 55.2 76.5 C55.8 79.3, 60 82, 60 82 C60 82, 64.2 79.3, 64.8 76.5 C65.5 73.2, 61.8 72.4, 60 74.8 Z"
                fill="#F48CA4"
                stroke={outlineInk}
                strokeWidth="1.2"
              />
            </g>
          ) : secretId === 'secret_cozy_homemaker' ? (
            <g>
              {/* Cozy Knitted Blush Scarf with Hanging Tail */}
              <path
                d="M37 65 Q60 76 83 65 Q83 73 60 80 Q37 73 37 65 Z"
                fill="#E38B78"
                stroke={outlineInk}
                strokeWidth="1.8"
              />
              <path
                d="M65 73 L74 73 L77 91 Q71 93 66 90 Z"
                fill="#D97865"
                stroke={outlineInk}
                strokeWidth="1.7"
                strokeLinejoin="round"
              />
              <line x1="67" y1="80" x2="75" y2="80" stroke="#FBE3D7" strokeWidth="1.5" strokeLinecap="round" />
              <line x1="67.5" y1="85.5" x2="75.5" y2="85.5" stroke="#FBE3D7" strokeWidth="1.5" strokeLinecap="round" />
            </g>
          ) : secretId === 'secret_active_buddy' ? (
            <g>
              {/* Explorer Sky-Gold Bandana */}
              <path
                d="M39 66.5 Q60 74.5 81 66.5 L60 86 Z"
                fill="#F0A538"
                stroke={outlineInk}
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              <path
                d="M60 72 L61.5 75.1 L65 75.5 L62.4 77.9 L63.1 81.2 L60 79.6 L56.9 81.2 L57.6 77.9 L55 75.5 L58.5 75.1 Z"
                fill="#FFF7D6"
                stroke={outlineInk}
                strokeWidth="0.9"
              />
            </g>
          ) : (
            <g>
              <path
                d="M40 66.5 Q60 74.5 80 66.5 Q80 71.5 60 77.5 Q40 71.5 40 66.5 Z"
                fill={secretId === 'secret_phoenix' ? '#FFB703' : '#9B6EE8'}
                stroke={outlineInk}
                strokeWidth="1.8"
              />
              <circle cx="60" cy="77" r="4.2" fill="#FFF7D6" stroke={outlineInk} strokeWidth="1.5" />
            </g>
          )}

          {/* Paws (with action poses: jump, claw scratch, ear scratch, or Maneki-Neko beckoning) */}
          {isSecretJumping ? (
            <g>
              <ellipse
                cx="42"
                cy="92"
                rx="6.4"
                ry="4.8"
                transform="rotate(-26 42 92)"
                fill={secretId === 'secret_maneki' ? '#FFFDF9' : coatFill}
                stroke={outlineInk}
                strokeWidth="2.1"
              />
              <ellipse
                cx="78"
                cy="92"
                rx="6.4"
                ry="4.8"
                transform="rotate(26 78 92)"
                fill={secretId === 'secret_maneki' ? '#FFFDF9' : coatFill}
                stroke={outlineInk}
                strokeWidth="2.1"
              />
            </g>
          ) : isSecretScratching ? (
            <g>
              <g className="cat-anim-scratch">
                <ellipse
                  cx="35"
                  cy="74"
                  rx="6.8"
                  ry="4.8"
                  transform="rotate(-24 35 74)"
                  fill={secretId === 'secret_maneki' ? '#FFFDF9' : coatFill}
                  stroke={outlineInk}
                  strokeWidth="2.1"
                />
                <circle cx="34.5" cy="74.5" r="1.8" fill="#F59FB0" />
                <path
                  d="M24 65 L19 70 M25 71 L20 76 M27 77 L22 82"
                  stroke="#E5892F"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  className="cat-anim-scratch-spark"
                />
              </g>
              <ellipse
                cx="73"
                cy="101.5"
                rx="6.4"
                ry="4.4"
                fill={secretId === 'secret_maneki' ? '#FFFDF9' : coatFill}
                stroke={outlineInk}
                strokeWidth="2.1"
              />
            </g>
          ) : secretId === 'secret_maneki' ? (
            <g>
              {/* Raised beckoning paw */}
              <g className="cat-anim-ear">
                <ellipse
                  cx="33"
                  cy="63"
                  rx="6.6"
                  ry="8.2"
                  transform="rotate(-14 33 63)"
                  fill="#FFFDF9"
                  stroke={outlineInk}
                  strokeWidth="2.1"
                />
                <circle cx="33" cy="63.5" r="2.2" fill="#F59FB0" />
                <circle cx="30.5" cy="59.8" r="1.1" fill="#F59FB0" />
                <circle cx="33.3" cy="59" r="1.1" fill="#F59FB0" />
                <circle cx="35.8" cy="60.1" r="1.1" fill="#F59FB0" />
              </g>
              <ellipse cx="73" cy="101.5" rx="6.4" ry="4.4" fill="#FFFDF9" stroke={outlineInk} strokeWidth="2.1" />
            </g>
          ) : (
            <g>
              <ellipse cx="47" cy="101.5" rx="6.4" ry="4.4" fill={coatFill} stroke={outlineInk} strokeWidth="2.1" />
              <ellipse cx="73" cy="101.5" rx="6.4" ry="4.4" fill={coatFill} stroke={outlineInk} strokeWidth="2.1" />
            </g>
          )}

          {/* Head Group */}
          <g
            className="cat-anim-head"
            transform={isSecretScratchingEar ? 'rotate(9 60 54)' : undefined}
          >
            {/* Ears */}
            <path
              d="M36 45 L33 19 Q33 15 39 18 L53 32 Z"
              fill={
                secretId === 'secret_maneki'
                  ? '#F08E42'
                  : secretId === 'secret_harmony_twins'
                  ? '#8EC89A'
                  : coatFill
              }
              stroke={outlineInk}
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
            <path d="M39 40 L37.5 24 L48.5 34 Z" fill={earInner} />
            <path
              d="M84 45 L87 19 Q87 15 81 18 L67 32 Z"
              fill={
                secretId === 'secret_maneki'
                  ? '#36302E'
                  : secretId === 'secret_harmony_twins'
                  ? '#F4B4C2'
                  : coatFill
              }
              stroke={outlineInk}
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
            <path d="M81 40 L82.5 24 L71.5 34 Z" fill={earInner} />

            {/* Head Oval */}
            <ellipse
              cx="60"
              cy="51.5"
              rx="27.5"
              ry="23"
              fill={coatFill}
              stroke={outlineInk}
              strokeWidth="2.4"
            />

            {/* Maneki Calico Forehead Patch */}
            {secretId === 'secret_maneki' && (
              <path d="M40 35 Q50 30 57 38 Q48 44 37 42 Z" fill="#F08E42" opacity="0.92" />
            )}

            {/* Phoenix Flame Crest */}
            {secretId === 'secret_phoenix' && (
              <path
                d="M55 30 Q60 15 65 28 Q70 20 68 32 Q60 35 52 32 Z"
                fill="#FFE066"
                stroke={outlineInk}
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
            )}

            {/* Harmony Rainbow Crown Star */}
            {secretId === 'secret_harmony' && (
              <path
                d="M60 22 L62.2 26.8 L67.4 27.4 L63.5 31 L64.6 36.2 L60 33.6 L55.4 36.2 L56.5 31 L52.6 27.4 L57.8 26.8 Z"
                fill="#FFE066"
                stroke="#9B6EE8"
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
            )}

            {/* Shadow Cat Golden Crescent Moon Forehead Mark */}
            {secretId === 'secret_shadow' && (
              <path
                d="M62.8 35.2 A4.6 4.6 0 1 0 62.8 43.2 A3.4 3.4 0 1 1 62.8 35.2 Z"
                fill="#F7C948"
              />
            )}

            {/* Mystic Cat Pointed Starry Witch Hat */}
            {secretId === 'secret_mystic' && (
              <g transform="translate(0, -3)">
                <ellipse cx="60" cy="33" rx="26" ry="5.5" fill="#2A204D" stroke="#140F28" strokeWidth="1.9" />
                <path
                  d="M44 32 L58 7 Q61 5 64 9 L75 32 Z"
                  fill="#342663"
                  stroke="#140F28"
                  strokeWidth="1.9"
                  strokeLinejoin="round"
                />
                <path d="M47.5 28.5 Q60 31.5 72.5 28.5" stroke="#F7C948" strokeWidth="2.8" fill="none" />
                <circle cx="59" cy="18" r="1.6" fill="#FFE680" />
                <circle cx="65" cy="24" r="1.2" fill="#D5B8FF" />
              </g>
            )}

            {/* Family Harmony Twins: Cute Twin Leaf Sprout on Head */}
            {secretId === 'secret_harmony_twins' && (
              <g>
                <path d="M60 30 Q60 22 54 19 Q50 25 58 29 Z" fill="#7AC48A" stroke={outlineInk} strokeWidth="1.4" />
                <path d="M60 30 Q61 21 67 19 Q70 25 62 29 Z" fill="#F29CB0" stroke={outlineInk} strokeWidth="1.4" />
              </g>
            )}

            {/* Cozy Homemaker: Soft Warm Headband Bow */}
            {secretId === 'secret_cozy_homemaker' && (
              <g>
                <path d="M46 33 Q60 28 74 33" stroke="#E38B78" strokeWidth="3.2" strokeLinecap="round" fill="none" />
                <circle cx="60" cy="30" r="3.2" fill="#FFF4E4" stroke={outlineInk} strokeWidth="1.3" />
              </g>
            )}

            {/* Active Co-op Buddy: Fluffy Cloud Forehead Tuft & Mini Star */}
            {secretId === 'secret_active_buddy' && (
              <g>
                <path
                  d="M52 34 Q55 28 60 31 Q65 28 68 34"
                  fill="#FFFFFF"
                  stroke={outlineInk}
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />
                <circle cx="60" cy="24.5" r="2.2" fill="#F5B942" />
              </g>
            )}

            {/* Rosy Cheeks */}
            <ellipse cx="39" cy="56.5" rx="5.2" ry="3.2" fill="#FF8CA4" opacity="0.55" />
            <ellipse cx="81" cy="56.5" rx="5.2" ry="3.2" fill="#FF8CA4" opacity="0.55" />

            {/* Expressive Sparkle Eyes */}
            <g className="cat-anim-blink">
              {isHappyAnim ? (
                <>
                  <path
                    d="M43 51 Q48 45.5 53 51"
                    stroke={secretId === 'secret_shadow' || secretId === 'secret_mystic' ? '#FFF6D8' : ink}
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    fill="none"
                  />
                  <path
                    d="M67 51 Q72 45.5 77 51"
                    stroke={secretId === 'secret_shadow' || secretId === 'secret_mystic' ? '#FFF6D8' : ink}
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    fill="none"
                  />
                </>
              ) : (
                <>
                  <circle cx="48" cy="50.5" r="5" fill={eyeColor} stroke={outlineInk} strokeWidth="1.5" />
                  <circle cx="48" cy="50.5" r="2.7" fill="#1C191F" />
                  <circle cx="46.4" cy="48.8" r="1.6" fill="#FFFFFF" />
                  <circle cx="50" cy="52.3" r="0.8" fill="#FFFFFF" />

                  <circle cx="72" cy="50.5" r="5" fill={eyeColor} stroke={outlineInk} strokeWidth="1.5" />
                  <circle cx="72" cy="50.5" r="2.7" fill="#1C191F" />
                  <circle cx="70.4" cy="48.8" r="1.6" fill="#FFFFFF" />
                  <circle cx="74" cy="52.3" r="0.8" fill="#FFFFFF" />
                </>
              )}
            </g>

            {/* Cute Nose & Happy Mouth */}
            <polygon points="57.6,55.2 62.4,55.2 60,57.8" fill="#F28FA2" />
            <path
              d="M54.5 59.3 Q57.2 62.4 60 59.1 Q62.8 62.4 65.5 59.3"
              stroke={secretId === 'secret_shadow' || secretId === 'secret_mystic' ? '#FFF6D8' : ink}
              strokeWidth="1.8"
              strokeLinecap="round"
              fill="none"
            />

            {/* Whiskers */}
            <g stroke={whiskerStroke} strokeWidth="1.25" strokeLinecap="round" opacity="0.6">
              <line x1="27" y1="50.5" x2="36.5" y2="52.5" />
              <line x1="26.5" y1="55.5" x2="36.5" y2="55.8" />
              <line x1="93" y1="50.5" x2="83.5" y2="52.5" />
              <line x1="93.5" y1="55.5" x2="83.5" y2="55.8" />
            </g>
          </g>

          {/* Secret Cat Ear-Scratch Raised Hind Paw */}
          {isSecretScratchingEar && (
            <g className="cat-anim-scratch-ear">
              <path
                d="M84 72 Q93 58 88 45 Q84 37 78 43 Q75 50 79 66 Z"
                fill={secretId === 'secret_maneki' ? '#FFFDF9' : coatFill}
                stroke={outlineInk}
                strokeWidth="2.1"
                strokeLinejoin="round"
              />
              <circle cx="83.5" cy="45.5" r="2" fill="#F59FB0" />
              <path
                d="M93 34 L98 30 M95 40 L101 39 M92 28 L95 23"
                stroke="#E5892F"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </g>
          )}
        </g>

        {/* Magical Twinkling Stars */}
        <path
          d="M19 28 L20.8 32.2 L25 34 L20.8 35.8 L19 40 L17.2 35.8 L13 34 L17.2 32.2 Z"
          fill="#F7D05A"
          className="toy-sparkle-twinkle"
        />
        <path
          d="M101 23 L102.4 26.2 L105.6 27.6 L102.4 29 L101 32.2 L99.6 29 L96.4 27.6 L99.6 26.2 Z"
          fill={sMeta.accentHex}
          className="toy-sparkle-twinkle"
        />

        {isHappyAnim && (
          <g className="cat-anim-heart">
            <path
              d="M95 30 C95 26 90 25 89 29 C88 25 83 26 83 30 C83 35 89 39 89 39 C89 39 95 35 95 30 Z"
              fill="#E66983"
            />
          </g>
        )}
      </svg>
    );
  }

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
  const isJumping = animState === 'jumping';
  const isScratchingEar = animState === 'scratchingEar';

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
    : isJumping
    ? 'cat-anim-jump'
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

  // Dedicated adorable sleeping poses: Curled Ball (นอนตัวกลม) & Belly-Up (นอนหงายท้อง)
  if (animState === 'sleepingCurled' || animState === 'sleepingBellyUp') {
    const isBellyUp = animState === 'sleepingBellyUp';
    const sleepScale = stage === 1 ? 0.86 : stage === 2 ? 0.94 : 1;
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 120 120"
        fill="none"
        className={`select-none overflow-hidden shrink-0 ${className}`}
        aria-label={`${meta.nameTh} (${isBellyUp ? 'นอนหงายท้อง' : 'นอนตัวกลม'})`}
      >
        <defs>
          <linearGradient id={`sleep-grad-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={spec.baseHex} />
            <stop offset="100%" stopColor={spec.shadeHex} />
          </linearGradient>
        </defs>

        {/* Ground shadow */}
        <ellipse
          cx="60"
          cy="106"
          rx={isBellyUp ? 39 : 36}
          ry="5.8"
          fill="currentColor"
          className="text-black/10 dark:text-white/10"
        />

        <g
          transform={`translate(0 ${(1 - sleepScale) * 14}) scale(${sleepScale})`}
          style={{ transformOrigin: '60px 104px' }}
        >
          <g className="cat-anim-nap-breathe">
            {isBellyUp ? (
              /* === BELLY-UP NAP (นอนหงายท้อง) === */
              <g>
                {/* Relaxed fluffy tail curled beside hip */}
                <path
                  d="M90 92 C104 94, 112 82, 103 74 C97 69, 91 76, 94 82 C95 85, 92 87, 86 86 Z"
                  fill={tailFill}
                  stroke={ink}
                  strokeWidth="2.3"
                  strokeLinejoin="round"
                />
                {/* Elongated belly-up body */}
                <ellipse
                  cx="66"
                  cy="86"
                  rx={effectiveChubby ? 32 : 29.5}
                  ry={effectiveChubby ? 19.5 : 17.5}
                  fill={`url(#sleep-grad-${uid})`}
                  stroke={ink}
                  strokeWidth="2.4"
                />
                {/* Coat patch accent */}
                {(spec.marking === 'patchwork' ||
                  spec.marking === 'cow_spots' ||
                  spec.marking === 'spotted' ||
                  spec.marking === 'tabby_stripes') && (
                  <ellipse cx="83" cy="89" rx="9" ry="7" fill={spec.patchHex} opacity="0.78" />
                )}
                {/* Soft cozy tummy facing upward */}
                <ellipse
                  cx="68"
                  cy="83"
                  rx={effectiveChubby ? 20 : 17.5}
                  ry={effectiveChubby ? 12.5 : 10.8}
                  fill={spec.bellyHex}
                  opacity="0.94"
                />
                {/* Collar peeking near neck */}
                <path
                  d="M47 75 Q52 84 48 94"
                  stroke={spec.collarHex}
                  strokeWidth="4.2"
                  strokeLinecap="round"
                  fill="none"
                />
                {/* Peaceful head resting back to the left */}
                <g transform="translate(34, 79) rotate(-14)">
                  <path
                    d="M-14 -7 L-19 -21 Q-16 -24 -10 -18 L-3 -12 Z"
                    fill={leftEarFill}
                    stroke={ink}
                    strokeWidth="2.2"
                    strokeLinejoin="round"
                  />
                  <path d="M-13 -10 L-16 -18 L-10 -14 Z" fill={spec.innerEarHex} />
                  <path
                    d="M6 -11 L15 -22 Q19 -20 17 -12 L13 -4 Z"
                    fill={rightEarFill}
                    stroke={ink}
                    strokeWidth="2.2"
                    strokeLinejoin="round"
                  />
                  <path d="M8 -12 L14 -18 L14 -10 Z" fill={spec.innerEarHex} />
                  <ellipse
                    cx="0"
                    cy="0"
                    rx="18.5"
                    ry="15.2"
                    fill={`url(#sleep-grad-${uid})`}
                    stroke={ink}
                    strokeWidth="2.3"
                  />
                  {spec.marking === 'tabby_stripes' && (
                    <path
                      d="M-4 -13 L-3 -8 M0 -14 L0 -7.5 M4 -13 L3 -8"
                      stroke={spec.patchHex}
                      strokeWidth="1.8"
                      strokeLinecap="round"
                    />
                  )}
                  <path
                    d="M-9.5 -0.5 Q-6 3.5 -2.5 -0.5"
                    stroke={closedEyeStroke}
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    fill="none"
                  />
                  <path
                    d="M2.5 -0.5 Q6 3.5 9.5 -0.5"
                    stroke={closedEyeStroke}
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    fill="none"
                  />
                  <ellipse cx="-11.5" cy="3.8" rx="3.6" ry="2.1" fill="#FF8CA4" opacity="0.58" />
                  <ellipse cx="11.5" cy="3.8" rx="3.6" ry="2.1" fill="#FF8CA4" opacity="0.58" />
                  <path d="M-2 2.4 Q0 1.6 2 2.4 L0 4.8 Z" fill={spec.noseHex} />
                  <path
                    d="M-3.5 6.2 Q0 8.8 3.5 6.2"
                    stroke={closedEyeStroke}
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    fill="none"
                  />
                </g>
                {/* 4 relaxed paws curled up in the air with tiny pink toe beans */}
                {[
                  { x: 52, y: 69, r: -18 },
                  { x: 64, y: 67, r: 12 },
                  { x: 80, y: 68, r: -12 },
                  { x: 91, y: 72, r: 20 },
                ].map((p, i) => (
                  <g key={i} transform={`translate(${p.x}, ${p.y}) rotate(${p.r})`}>
                    <ellipse
                      cx="0"
                      cy="0"
                      rx="5.4"
                      ry="6.6"
                      fill={pawFill}
                      stroke={ink}
                      strokeWidth="2.1"
                    />
                    <circle cx="0" cy="0.6" r="1.8" fill="#F59FB0" />
                    <circle cx="-1.9" cy="-2.2" r="0.85" fill="#F59FB0" />
                    <circle cx="0.2" cy="-2.8" r="0.85" fill="#F59FB0" />
                    <circle cx="2.1" cy="-2" r="0.85" fill="#F59FB0" />
                  </g>
                ))}
              </g>
            ) : (
              /* === CURLED BALL NAP (นอนตัวกลม) === */
              <g>
                {/* Cozy round curled-up body */}
                <ellipse
                  cx="61"
                  cy="83"
                  rx={effectiveChubby ? 36 : 33}
                  ry={effectiveChubby ? 24 : 21.5}
                  fill={`url(#sleep-grad-${uid})`}
                  stroke={ink}
                  strokeWidth="2.4"
                />
                {/* Cute back stripes / patches on curled back */}
                {spec.marking === 'tabby_stripes' && (
                  <g stroke={spec.patchHex} strokeWidth="2.6" strokeLinecap="round" opacity="0.82">
                    <path d="M62 63 Q70 70 67 80" fill="none" />
                    <path d="M72 65 Q80 72 77 82" fill="none" />
                    <path d="M81 70 Q87 76 84 85" fill="none" />
                  </g>
                )}
                {(spec.marking === 'patchwork' ||
                  spec.marking === 'cow_spots' ||
                  spec.marking === 'spotted' ||
                  spec.marking === 'tortie_marbled') && (
                  <>
                    <ellipse cx="76" cy="75" rx="11" ry="8.5" fill={spec.patchHex} opacity="0.85" />
                    <ellipse cx="64" cy="67" rx="6.5" ry="4.5" fill={spec.patch2Hex} opacity="0.72" />
                  </>
                )}
                {/* Plush tail wrapped tightly around front curve */}
                <path
                  d="M84 91 C99 85, 99 66, 82 65 C74 65, 71 72, 77 75 C85 79, 82 94, 62 99 C48 103, 39 99, 39 94"
                  fill={tailFill}
                  stroke={ink}
                  strokeWidth="2.3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {/* Snug sleeping head tucked onto front paws */}
                <g transform="translate(46, 75)">
                  <path
                    d="M-15 -7 L-18 -22 Q-14 -25 -8 -18 L-3 -12 Z"
                    fill={leftEarFill}
                    stroke={ink}
                    strokeWidth="2.2"
                    strokeLinejoin="round"
                  />
                  <path d="M-14 -10 L-15 -18 L-9 -14 Z" fill={spec.innerEarHex} />
                  <path
                    d="M5 -12 L13 -22 Q18 -20 17 -12 L13 -5 Z"
                    fill={rightEarFill}
                    stroke={ink}
                    strokeWidth="2.2"
                    strokeLinejoin="round"
                  />
                  <path d="M8 -13 L13 -18 L14 -10 Z" fill={spec.innerEarHex} />
                  <ellipse
                    cx="0"
                    cy="0"
                    rx="19.5"
                    ry="16"
                    fill={`url(#sleep-grad-${uid})`}
                    stroke={ink}
                    strokeWidth="2.3"
                  />
                  <path
                    d="M-10 0 Q-6 4 -2 0"
                    stroke={closedEyeStroke}
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    fill="none"
                  />
                  <path
                    d="M3 0 Q7 4 11 0"
                    stroke={closedEyeStroke}
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    fill="none"
                  />
                  <ellipse cx="-11.5" cy="4.5" rx="3.6" ry="2.1" fill="#FF8CA4" opacity="0.58" />
                  <ellipse cx="11.5" cy="4.5" rx="3.6" ry="2.1" fill="#FF8CA4" opacity="0.58" />
                  <path d="M-2 2.8 Q0 2 2 2.8 L0 5.2 Z" fill={spec.noseHex} />
                  <path
                    d="M-3.5 6.8 Q0 9 3.5 6.8"
                    stroke={closedEyeStroke}
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    fill="none"
                  />
                </g>
                {/* Tucked cozy front paw under chin */}
                <ellipse cx="52" cy="94.5" rx="6.5" ry="4.2" fill={pawFill} stroke={ink} strokeWidth="2.1" />
              </g>
            )}
          </g>
        </g>

        {/* Peaceful Floating Zzz */}
        <g className="cat-anim-zzz">
          <text x="83" y="45" fontSize="13" fontWeight="700" fill="#5E6B63">
            z
          </text>
          <text x="93" y="34" fontSize="16" fontWeight="700" fill="#2F6B4F">
            Z
          </text>
        </g>
      </svg>
    );
  }

  // Dedicated adorable body-licking pose (เลียตัวแต่งขน)
  if (animState === 'lickingBody') {
    const lickScale = stage === 1 ? 0.86 : stage === 2 ? 0.94 : 1;
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 120 120"
        fill="none"
        className={`select-none overflow-hidden shrink-0 ${className}`}
        aria-label={`${meta.nameTh} (เลียตัวแต่งขน)`}
      >
        <defs>
          <linearGradient id={`lick-grad-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={spec.baseHex} />
            <stop offset="100%" stopColor={spec.shadeHex} />
          </linearGradient>
        </defs>

        {/* Ground shadow */}
        <ellipse
          cx="60"
          cy="106"
          rx="34"
          ry="5.8"
          fill="currentColor"
          className="text-black/10 dark:text-white/10"
        />

        <g
          transform={`translate(0 ${(1 - lickScale) * 14}) scale(${lickScale})`}
          style={{ transformOrigin: '60px 104px' }}
        >
          {/* Plush tail curling softly behind back-right */}
          <path
            d="M84 95 C100 91, 105 74, 93 68 C86 65, 82 72, 87 76 C93 81, 90 93, 76 98"
            fill={tailFill}
            stroke={ink}
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Plump seated hunched body curving into grooming posture */}
          <ellipse
            cx="64"
            cy="84"
            rx={effectiveChubby ? 27 : 24.5}
            ry={effectiveChubby ? 21 : 19.5}
            fill={`url(#lick-grad-${uid})`}
            stroke={ink}
            strokeWidth="2.4"
          />

          {/* Coat markings on back / flank */}
          {spec.marking === 'tabby_stripes' && (
            <g stroke={spec.patchHex} strokeWidth="2.3" strokeLinecap="round" opacity="0.82">
              <path d="M68 68 Q75 74 72 82" fill="none" />
              <path d="M77 72 Q83 78 80 86" fill="none" />
            </g>
          )}
          {(spec.marking === 'patchwork' ||
            spec.marking === 'cow_spots' ||
            spec.marking === 'spotted' ||
            spec.marking === 'tortie_marbled') && (
            <>
              <ellipse cx="75" cy="76" rx="9.5" ry="7.5" fill={spec.patchHex} opacity="0.84" />
              <ellipse cx="64" cy="70" rx="5.5" ry="4" fill={spec.patch2Hex} opacity="0.72" />
            </>
          )}

          {/* Soft tummy / flank highlight */}
          <ellipse
            cx="64"
            cy="88"
            rx={effectiveChubby ? 15 : 13}
            ry={effectiveChubby ? 11.5 : 10}
            fill={spec.bellyHex}
            opacity="0.72"
          />

          {/* Collar peeking near shoulder */}
          <path
            d="M47 71 Q56 77 62 72"
            stroke={spec.collarHex}
            strokeWidth="3.8"
            strokeLinecap="round"
            fill="none"
          />

          {/* Tucked hind leg haunch */}
          <ellipse
            cx="77"
            cy="95"
            rx={effectiveChubby ? 12 : 11}
            ry="7.8"
            fill={`url(#lick-grad-${uid})`}
            stroke={ink}
            strokeWidth="2.2"
          />

          {/* Steady front paw planted on ground */}
          <ellipse cx="45" cy="99" rx="6.6" ry="4.8" fill={pawFill} stroke={ink} strokeWidth="2.1" />
          <path d="M43 98 V101 M46.5 98 V101" stroke={ink} strokeWidth="1.2" strokeLinecap="round" opacity="0.6" />

          {/* Animated grooming head bending lovingly toward its flank */}
          <g className="cat-anim-lick-head">
            <g transform="translate(49, 60) rotate(24)">
              <path
                d="M-15 -7 L-19 -22 Q-14 -25 -8 -18 L-3 -12 Z"
                fill={leftEarFill}
                stroke={ink}
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              <path d="M-14 -10 L-16 -18 L-10 -14 Z" fill={spec.innerEarHex} />
              <path
                d="M5 -12 L13 -22 Q18 -20 17 -12 L13 -4 Z"
                fill={rightEarFill}
                stroke={ink}
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              <path d="M8 -13 L13 -18 L14 -10 Z" fill={spec.innerEarHex} />
              <ellipse
                cx="0"
                cy="0"
                rx="18.5"
                ry="15.2"
                fill={`url(#lick-grad-${uid})`}
                stroke={ink}
                strokeWidth="2.3"
              />
              {spec.marking === 'tabby_stripes' && (
                <path
                  d="M-4 -13 L-3 -8 M0 -14 L0 -7.5 M4 -13 L3 -8"
                  stroke={spec.patchHex}
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
              )}
              <path
                d="M-9.5 -0.5 Q-6 3.5 -2.5 -0.5"
                stroke={closedEyeStroke}
                strokeWidth="2.2"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d="M2.5 -0.5 Q6 3.5 9.5 -0.5"
                stroke={closedEyeStroke}
                strokeWidth="2.2"
                strokeLinecap="round"
                fill="none"
              />
              <ellipse cx="-11" cy="4" rx="3.5" ry="2" fill="#FF8CA4" opacity="0.58" />
              <ellipse cx="11" cy="4" rx="3.5" ry="2" fill="#FF8CA4" opacity="0.58" />
              <path d="M-2 2.6 Q0 1.8 2 2.6 L0 5 Z" fill={spec.noseHex} />
              <path
                d="M-3.4 6.4 Q0 8.2 3.4 6.4"
                stroke={closedEyeStroke}
                strokeWidth="1.5"
                strokeLinecap="round"
                fill="none"
              />
              {/* Animated cute pink tongue licking side fur */}
              <g className="cat-anim-lick-tongue">
                <path
                  d="M-2.2 7.2 Q0 14.5 3.6 12.8 Q5.4 11.4 2.4 7.2 Z"
                  fill="#F78DA7"
                  stroke={ink}
                  strokeWidth="1.2"
                  strokeLinejoin="round"
                />
                <line x1="0.4" y1="8.2" x2="1.2" y2="11.2" stroke="#D96584" strokeWidth="0.9" strokeLinecap="round" />
              </g>
            </g>
          </g>

          {/* Subtle grooming motion sparkle over flank */}
          <g className="cat-anim-lick-sparkle">
            <path d="M72 60 Q76 57 80 60" stroke="#E09A5C" strokeWidth="1.6" strokeLinecap="round" fill="none" />
            <path d="M76 54 L77.3 56.7 L80 58 L77.3 59.3 L76 62 L74.7 59.3 L72 58 L74.7 56.7 Z" fill="#F5C35B" />
          </g>
        </g>
      </svg>
    );
  }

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
        className={`text-black/10 dark:text-white/10 ${isJumping ? 'cat-anim-jump-shadow' : ''}`}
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
          {isJumping ? (
            <g>
              {/* Joyful lifted paws mid-hop */}
              <ellipse
                cx="42"
                cy="91.5"
                rx="6.4"
                ry="4.8"
                transform="rotate(-26 42 91.5)"
                fill={pawFill}
                stroke={ink}
                strokeWidth="2.1"
              />
              <circle cx="42" cy="92" r="1.6" fill="#F59FB0" />
              <ellipse
                cx="78"
                cy="91.5"
                rx="6.4"
                ry="4.8"
                transform="rotate(26 78 91.5)"
                fill={pawFill}
                stroke={ink}
                strokeWidth="2.1"
              />
              <circle cx="78" cy="92" r="1.6" fill="#F59FB0" />
              {/* Hop motion streaks */}
              <path
                d="M35 103 L33 108 M85 103 L87 108"
                stroke="#7AC49D"
                strokeWidth="1.8"
                strokeLinecap="round"
                opacity="0.85"
              />
            </g>
          ) : isScratching ? (
            <g>
              <g className="cat-anim-scratch">
                <ellipse
                  cx="35"
                  cy="73"
                  rx="6.8"
                  ry="4.8"
                  transform="rotate(-24 35 73)"
                  fill={pawFill}
                  stroke={ink}
                  strokeWidth="2.1"
                />
                <circle cx="34.5" cy="73.5" r="1.8" fill="#F59FB0" />
                <circle cx="32" cy="71.2" r="0.9" fill="#F59FB0" />
                <circle cx="34.5" cy="70.4" r="0.9" fill="#F59FB0" />
                <circle cx="37" cy="71.5" r="0.9" fill="#F59FB0" />
                <path
                  d="M24 64 L18.5 69.5 M25.5 70 L20 75.5 M27.5 76 L22 81.5"
                  stroke="#D97724"
                  strokeWidth="2"
                  strokeLinecap="round"
                  className="cat-anim-scratch-spark"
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
          <g
            className={isSleeping ? '' : isGrooming ? 'cat-anim-groom' : 'cat-anim-head'}
            transform={isScratchingEar ? 'rotate(9 60 54)' : undefined}
          >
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
            ) : isEating || isHappy || isGrooming || isScratchingEar ? (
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

          {/* Cute Hind Paw Raised Scratching Right Ear */}
          {isScratchingEar && (
            <g className="cat-anim-scratch-ear">
              <path
                d="M84 72 Q93 58 88 45 Q84 37 78 43 Q75 50 79 66 Z"
                fill={pawFill}
                stroke={ink}
                strokeWidth="2.1"
                strokeLinejoin="round"
              />
              <circle cx="83.5" cy="45.5" r="1.9" fill="#F59FB0" />
              <circle cx="81.2" cy="42.5" r="0.9" fill="#F59FB0" />
              <circle cx="84.2" cy="41.8" r="0.9" fill="#F59FB0" />
              <path
                d="M93 34 L98 30 M95 40 L101 39 M92 28 L95 23"
                stroke="#D9822B"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </g>
          )}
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

      {/* Floating Hearts when happy/petted/eating/playing/jumping */}
      {(isHappy || isEating || isPlaying || isJumping) && !thin && (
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
