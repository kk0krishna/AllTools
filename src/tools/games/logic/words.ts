/** Word lists written for this site. */

/** Common words used as Word Guess answers. */
export const ANSWERS: readonly string[] = (
  "about above actor adapt after again agree ahead alarm album alert alive allow alone along amber angle apart apple apron arena argue arise armor " +
  "arrow aside attic audio avoid awake award bacon badge baker basic basin beach beard begin below bench berry birth black blade blame blank blast " +
  "blaze blend bless blind block bloom board boast bonus boost booth brain brake brand brave bread break brick bride brief bring broad broom brown " +
  "brush build bunch cabin cable camel canal candy cargo carry carve catch cause cedar chain chair chalk charm chart chase cheap check cheek cheer " +
  "chess chest chief child chill choir chose civic civil claim clean clear climb clock close cloth cloud clown coach coast color comet comic coral " +
  "couch count court cover crane crash cream creek crisp cross crowd crown crust curve cycle daily dairy dance debut delay depth diary diner dozen " +
  "draft drain drama dream dress drift drill drink drive eager eagle early earth elbow empty enjoy enter equal error essay event exact extra fable " +
  "faith fancy feast fence fever fiber field final first flame flash fleet float flock floor flour fluid flute focus force forge forty found frame " +
  "fresh front frost fruit funny ghost giant given glass globe glory glove grace grade grain grand grant grape graph grass great green greet grill " +
  "group guard guess guest guide habit happy haste heart heavy hedge hello honey honor horse hotel house human humor ideal image index inner input " +
  "issue ivory jelly jewel joint judge juice kayak knife knock label large later laugh layer learn lemon level light limit linen liver local logic " +
  "loyal lucky lunar lunch magic major maple march match maybe mayor medal melon mercy merit metal meter minor model money month moral motor mount " +
  "mouse mouth movie music nerve never night noble noise north novel nurse ocean offer often olive onion opera orbit order organ other outer owner " +
  "paint panel paper party pasta patch pause peace peach pearl pedal phone photo piano piece pilot pitch pizza place plain plane plant plate plaza " +
  "point polar porch pound power press price pride prime print prize proof proud pulse punch puppy queen quest quick quiet quilt radar radio raise " +
  "ranch range rapid reach ready relax reply rider ridge right river roast robot rocky round route royal rural salad sauce scale scarf scene scent " +
  "scope score scout sense serve seven shade shape share sharp sheep sheet shelf shell shine shirt shore short shout sight silly since skate skill " +
  "skirt sleep slice slide small smart smile smoke snack solar solid solve sound south space spare spark speak speed spell spend spice spoon sport " +
  "stack staff stage stair stamp stand start state steam steel stick still stone store storm story stove straw sugar sunny super sweet swift swing " +
  "table teach thank theme thick thing think third three throw tiger tight title toast today tooth torch total touch towel tower track trade trail " +
  "train treat trend trial truck trunk trust truth tulip uncle under union unity upper urban usual value video visit vital vivid vocal voice wagon " +
  "waste watch water whale wheat wheel white whole woman world worth wrist write yacht young youth zebra"
).split(" ");

/** Themes for Word Search and Hangman. Every word is 4 to 10 letters. */
export const THEMES = {
  animals: "elephant giraffe kangaroo dolphin penguin leopard hamster octopus buffalo peacock squirrel tortoise crocodile hedgehog antelope lobster".split(" "),
  food: "pancake sandwich noodles chocolate avocado broccoli cinnamon mushroom pineapple spaghetti omelette biscuit pumpkin lasagne blueberry pretzel".split(" "),
  space: "asteroid telescope satellite astronaut galaxy eclipse neptune mercury saturn rocket gravity nebula meteorite universe starlight orbit".split(" "),
  travel: "passport suitcase airport compass backpack journey souvenir platform departure adventure mountain island harbour ticket customs postcard".split(" "),
  body: "shoulder stomach skeleton forehead eyebrow kidney muscle artery elbow ankle throat thumb finger spine knuckle tongue".split(" "),
  music: "trumpet orchestra keyboard melody harmony concert saxophone violin guitar rhythm conductor drummer clarinet chorus ballad tempo".split(" "),
} as const;

export type Theme = keyof typeof THEMES;
