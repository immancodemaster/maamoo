// Question packs: the question of the day fits what the two are to each other.
// Each pack = its own questions mixed with SHARED ones that suit anyone, so a pack
// runs for about ten weeks or more before a question comes back.

const SHARED = [
  'If your mood today was weather, what would it be?',
  'What made you laugh the most this week?',
  'What would you like to copy from me?',
  'If I gave you one superpower, what would you pick?',
  'What would you do on a full day without your phone?',
  'When you feel low, what can I say to help?',
  'Tell me something I still don\'t know about you.',
  'What did you want to be when you were little?',
  'What was the best day of your life?',
  'What is on your mind the most right now?',
  'If you could learn one new thing, what would it be?',
  'Whose advice do you still remember? What was it?',
  'What are you most proud of in yourself?',
  'What do you want to finish by next month?',
  'You win ₹1 lakh in a lottery. What do you do first?',
  'Tell me a funny school story you can\'t forget.',
  'How have you changed this year?',
  'What small thing scares you?',
  'If we opened a shop together, what would we sell?',
  'If your life was a movie, what would the title be?',
  'How should I show you I am upset, so you get it easily?',
  'When you need time alone, how can I tell?',
  'Tell me one nice small moment from today.',
  'What is your comfort food and your comfort song?',
  'If we swapped jobs for a day, what would I mess up?'
];

const LOVERS = [
  'What do you remember from our first talk?',
  'What do I do that makes you smile?',
  'If we went on a trip together, where would we go?',
  'What is my worst habit?',
  'What is your favourite thing I ever said to you?',
  'Did you think of me and smile today? Why?',
  'What movie title fits our love story?',
  'How many marks out of 10 for my cooking?',
  'What did you think when you first saw me?',
  'What is your favourite "our" song?',
  'When do I look cute while fighting?',
  'What should our Sundays look like in 5 years?',
  'Which emoji is me?',
  'If we swapped places, what would you do first?',
  'What kind of message from me do you like most?',
  'Who says sorry more, you or me?',
  'What is your favourite photo of us, and why?',
  'What do you do when you are bored without me?',
  'What do you brag about me to your friends?',
  'If we had a pet, what would we call it?',
  'What can I do to make you happy?',
  'What are you still trying to understand about me?',
  'How many marks out of 10 for our first date?',
  'If I bought you a gift, what would you want?',
  'What should we learn together?',
  'What makes you feel most loved by me?',
  'After we fight, what should we do first?',
  'What did we do in the early days that we should do again?'
];

const FRIENDS = [
  'How did our friendship start? Tell your version.',
  'What is the silliest plan we ever made?',
  'What do I do that makes you say "that is so you"?',
  'If I got caught, what excuse would you give for me?',
  'What is the theme song of our friendship?',
  'If we started a YouTube channel, what would we call it?',
  'What is my most famous line? Say it like me.',
  'What would my job be in a zombie attack?',
  'What was the funniest part of a trip we took?',
  'What do you think I am really good at?',
  'Which trip did we plan but never take?',
  'What would you order for me at the canteen?',
  'If I got famous, what secret would you tell the news?',
  'Tell me your worst exam story.',
  'Do you remember a time I helped you?',
  'Which of us is always late? What is the record?',
  'Where will we meet ten years from now?',
  'What is my contact name on your phone? Why?',
  'If our friendship had one rule, what would it be?',
  'When things are hard, what stops you from telling me?',
  'What is the worst advice I ever gave you?',
  'If we were in a movie, who is the hero and who is the comedian?',
  'Be honest, which habit should I change?',
  'Suggest a new song you like.',
  'Say one nice thing about me today, no teasing.'
];

const DISTANCE = [
  'What should we do first when we meet next?',
  'What can you see from your window right now?',
  'If I was next to you today, what would we be doing?',
  'What is the best time of your day to talk to me?',
  'What is your favourite part of our calls?',
  'What do you miss most about me in person?',
  'Where in your town do you want to take me?',
  'What was the best moment when we last met?',
  'How many marks out of 10 for your food today?',
  'If I sent you a parcel, what should be inside?',
  'When I reply late, what goes through your mind?',
  'How can I tell you I am busy without hurting you?',
  'Which new friend of yours should I meet?',
  'What small thing should we do every day, even far apart?',
  'Tell me something you saw on the road or bus today.',
  'If your train ticket was booked right now, where would we go first?',
  'What in your room reminds you of me?',
  'Is there anything good about being far apart?',
  'What would be fun to do together on a video call?',
  'On a hard day, do you want a call or is a message enough?',
  'If we lived in the same town, how would a normal Tuesday be?',
  'If I came to your town as a surprise, what would you do?',
  'What do you want to hear in my voice today?',
  'If our countdown had a name, what would it be?',
  'When did you feel most alone this week?'
];

const MARRIED = [
  'What did I do at home this week that helped you?',
  'Which housework do you hate the most?',
  'What new thing did you learn about me after the wedding?',
  'What funny thing at our wedding did no one else notice?',
  'How stressed are you today, out of 10? What can I do?',
  'What new habit should we start at home?',
  'Who cooks on Sunday? What is the menu?',
  'What is the best time of the week for just us two?',
  'What should we save a little money for this month?',
  'What do you miss most from your parents\' home?',
  'When I am very tired, what do you wish we would do?',
  'What is your favourite corner of our home?',
  'What did we do before the wedding that we should start again?',
  'How should we talk when we have a big choice to make?',
  'What did you notice even though I never said it?',
  'How should our first 10 minutes after work be?',
  'What small thing should we do for our next anniversary?',
  'Which new dish should we try?',
  'How can we make some me-time for you?',
  'Who talks first after we fight? Is that fair?',
  'How will our home look ten years from now?',
  'What did you forget to thank me for this week?',
  'What is our best escape plan at a family function?',
  'What can we do at home without TV or phones?',
  'What small thing do you love about our life right now?'
];

// One question from the pack's own list, then one shared, and so on; leftovers go at the end.
function mix(own) {
  const out = [];
  for (let i = 0; i < Math.max(own.length, SHARED.length); i += 1) {
    if (own[i]) out.push(own[i]);
    if (SHARED[i]) out.push(SHARED[i]);
  }
  return out;
}

export const QUESTION_PACKS = [
  { id: 'close', label: 'Anyone', emoji: '✨', hint: 'Suits any two people', questions: SHARED },
  { id: 'friends', label: 'Friends', emoji: '🤝', hint: 'Gang comedy and honest talk', questions: mix(FRIENDS) },
  { id: 'lovers', label: 'Lovers', emoji: '💘', hint: 'Our story, our song', questions: mix(LOVERS) },
  { id: 'distance', label: 'Long distance', emoji: '🚆', hint: 'You live in different towns', questions: mix(DISTANCE) },
  { id: 'married', label: 'Newly married', emoji: '🏡', hint: 'Home, work and you two', questions: mix(MARRIED) }
];

export const isPack = (id) => QUESTION_PACKS.some((p) => p.id === id);
export const packInfo = (id) => QUESTION_PACKS.find((p) => p.id === id) || QUESTION_PACKS[0];

// The pack the two picked, or a guess from what they are to each other.
// Lovers and friends only when both sides said so; anything mixed gets the neutral pack.
export function packFor(couple) {
  if (isPack(couple?.qPack)) return couple.qPack;
  const a = couple?.profiles?.partnerA?.relation?.type;
  const b = couple?.profiles?.partnerB?.relation?.type;
  if (a === 'lover' && b === 'lover') return 'lovers';
  if (a === 'bestie' && b === 'bestie') return 'friends';
  return 'close';
}
