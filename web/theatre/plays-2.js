// Original two-handers, second half. The script format is explained at the top of script.js.
export const PLAYS_2 = [
{ id: 'vacancy', title: 'A vacancy on Tuesday', mood: 'Something absurd', art: 'calendar',
  line: 'A person applies for the position of Tuesday. The last one tried to be memorable.',
  parts: { O: { name: 'Oddy', is: 'Interviews the days of the week. Used to be one.', wear: ['A collar and tie, with pyjamas', 'A rubber stamp, or a potato', 'Two pairs of glasses'] },
           P: { name: 'Pim', is: 'Forty-one years as a person. Would like a change.', wear: ['The plainest thing you own', 'Something grey', 'A hat you can take off respectfully'] } },
  props: 'Oddy: papers, a pen, and a coin in your pocket now. Pim: one sheet of paper.',
  text: `
@ bureau lamp
> O: You have a pen and a great many papers. Some of them are upside down. That is how they came.
O: Name?
P: Pim.
O: And you're applying to be a Tuesday.
P: Yes.
O: Not a Friday.
P: No.
O: Only they get in here, and sit down, and it turns out they want to be a Friday.
P: I wouldn't know what to do with my hands.
O: You understand it's the whole day? We've had people ask to come in at lunch.
P: I'd start at midnight.
O: Everybody starts at midnight. Why did you leave your last position?
P: I was a person.
O: For long?
P: Forty-one years.
O: And what would you say you achieved?
P: I was often standing where somebody else needed to get past.
> O: Look up, for the first time. Look Pim over.
O: That's very promising. References?
P: I've got one from the fourteenth of March.
> P: Pass the sheet of paper out of the side of your picture.
> O: Take it in from the side of yours. Be impressed by it, against your will.
O (reading): "Mild, with some cloud." He doesn't say that about everybody.
P: We only met the once.
O: What's your greatest weakness?
P: Afternoons.
O: Everyone says afternoons.
P: I can feel it going, at about ten to four. I just can't stop it.
O: Would you be willing to relocate?
P: Where to?
O: Wednesday.
P: I used to know a Wednesday. He could never quite get to the end of a
> both: Wait for the end of that sentence. Wait longer. It isn't coming.
O: Yes. It takes them like that. Now, there's a practical. Don't be nervous. Do me two o'clock.
P: Now?
O: In your own time. That's rather the point.
> P: Do two o'clock. Look just above the camera for five whole seconds. Nothing happens. It has to keep happening.
! tick | A clock, ticking, in some other room | O
O (shaken): Oh, that's good.
P: Was it?
O: I felt I ought to have been somewhere. Do me ten to four.
> P: Do ten to four. It is two o'clock again, only heavier, and somewhere in it there is a biscuit.
O: Where did you train?
P: In a waiting room.
O: It shows.
@ bureau dusk
> O: Put the pen down. This is the part you don't enjoy.
O: I'm obliged to tell you why there's a vacancy.
P: I heard he left.
O: He tried to be memorable.
P: Oh, no.
O: It began small. A rainbow. Then there was something with some geese. And then one week, Pim, he had a parade. On a Tuesday. People took the morning off. They brought children.
P: What happened to him?
O: He's a bank holiday now. Works one day a year, and it rains.
P: I'd never have a parade.
O: That's what he said. He sat in that chair and said, "Nobody will know I was there."
P: But that's what I'm good at.
O: What is?
P: Nobody knowing I was there. I don't even have to try. I went to a surprise party once. It was for me. I came in, and nobody noticed, so I stood at the back. It was nice. They all kept looking at the door.
> both: That was funny. Now let it be the other thing as well. Count four.
O: I wasn't always behind this desk, you know.
P: No?
O: I was a Sunday.
P: You weren't.
O: Eleven years.
P: Which part?
O: The evening.
> P: Take off your hat. If you haven't got a hat, take it off anyway.
O: You'd come in over the roofs, doing your very best. Pink. I used to do quite a lot of pink. And they'd look up at you, and they'd think of work. You could see it go from window to window, like somebody putting out lamps.
P: That wasn't you. That was Monday.
O: It's good of you to say so.
P: I liked Sunday evenings.
O: Nobody likes them.
P: There was toast.
> O: Turn right away from the camera. You need a moment with the filing.
O: What toast?
P: About ten to seven. I had a room at the back then. I used to open the window, and there'd be toast. From next door, I suppose.
O: There was nobody next door.
P: No. I did wonder about that.
O: It wasn't in the duties. I just thought, one person. Every week, somewhere. I never knew if anybody noticed.
> both: Don't look at each other. You both know exactly where the other one is.
> O: Turn back. Pick up the stamp. Be official, if you can.
O: You've got the job.
P: When do I start?
! chime | It strikes midnight | O
O: Then.
@ bureau dawn
> P: Begin. Sit up a little. You are an entire day now. Try not to let it show.
P: Could I ask for one thing?
O: No parades.
P: No. Only, at ten past four, could there be something? Not for everybody. One person puts a hand in a coat pocket, and there's a coin in it, from last winter. That's all.
O: That's how it starts.
P: It isn't a rainbow.
O: It's how geese start, Pim.
P: Nobody would know it was me.
> O: Look at Pim. Look at the rules. Turn the rules face down.
O: Which person?
P: I hadn't thought. Anybody. Somebody at a desk.
@ bureau day
! tick | The clock, in the other room. It is the afternoon | P
> O: Work. Stamp things. You have forgotten that Pim is there. Pim is extremely good at this.
O: Next!
> O: Nobody comes. Look about. Something is pleasant, and you can't think what.
O: Quiet, today. What is it, today?
> P: Say nothing. You have never been so proud.
> O: Put your hand in your pocket. Find the coin.
! coin | One small, bright note | P
O: Ten past four.
> O: Look up at the light. Don't look at Pim. Very nearly smile.
O (softly, to the afternoon): No parades.
` },

{ id: 'sunbeam', title: 'The matter of the sunbeam', mood: 'A courtroom farce', art: 'gavel',
  line: 'CR Holdings has sold a patch of sunlight on the courtroom floor. Several times.',
  parts: { J: { name: 'Judge Chappy', is: 'On the bench. Also, to her regret, in the witness box.', wear: ['A dressing gown, worn as a robe', 'A white tea towel on your head, or a dignified absence of one', 'A hairbrush, for a gavel'] },
           C: { name: 'CR', is: 'The accused. Also his own lawyer. They admire each other.', wear: ['A tie, but not for a shirt', 'A hat you can get on and off quickly. A saucepan is a hat', 'A pen in every pocket'] } },
  props: 'Judge: something to bang, and one piece of very good paper. CR: the hat. Chairs that slide.',
  text: `
@ court day
> J: Raise the hairbrush. Bring it down with enormous authority. CR has the sound of it, and CR should make you wait.
! gavel | The gavel. CR, take your time | C
J: Order.
C: Nobody said anything.
J: I was ahead of you. This is the Town against CR Holdings. Mr CR, you are charged with selling a sunbeam.
C: Selling shares in a sunbeam. I'd never sell the whole thing. I'm not a crook.
J: This sunbeam.
> both: Look at it. It's on the floor between you, and it's the most comfortable place in the building.
C: That's the asset, yes.
J: It falls on the floor of my court at ten o'clock every morning. It does not belong to you.
C: Nobody else had done the paperwork.
J: How many shares did you sell?
C: A hundred.
J: And what does each one entitle the holder to?
C: Ten per cent.
J: A hundred shares, of ten per cent.
C: Demand was very strong.
J: How do you plead?
C: I'd like to speak to my lawyer.
J: Who is your lawyer?
> C: Put the hat on. You are now your own lawyer, and you think very highly of him.
C (the lawyer): I am, Your Honour. And may I say what a privilege it is to represent a cat of his quality.
J: You're the same cat.
C (the lawyer): We've worked together for years.
J: Does your client have anything to say?
> C: Hat off.
C (the accused): On the advice of my lawyer, no.
> C: Hat on.
C (the lawyer): Wise.
J: Call your first witness.
C (the lawyer): The defence calls Judge Chappy.
> J: Say nothing. Say it for a long time.
J: I am the judge.
C: And were you, or were you not, in this room at ten o'clock on the morning of the ninth?
J: I am in this room at ten o'clock every morning.
C: She admits it. Would the witness kindly take the stand?
> J: Slide your chair one foot to the side, with great dignity. You are now in the witness box. When you're the judge, slide back. Both of you are on oath.
C: You are Judge Chappy?
J (the witness): You know I am.
C: Would you direct the witness to answer?
> J: Slide. You are on the bench.
J (the judge): The witness will answer the question.
> J: Slide. You are in the box.
J (the witness): Yes.
C: On the morning in question, where exactly were you sitting?
J (the witness): Objection.
C: You can't object. You're the witness.
> J: Slide.
J (the judge): I'll allow it. Objection sustained.
C: On what grounds?
J (the judge): I know her. She wouldn't object without a reason.
C: Then I'll put it another way. Would the witness say that it was a warm floor?
> J: Slide.
J (the witness): It was an adequate floor.
C: Was it, in fact, that floor?
> both: Look at the sunbeam.
J (the witness): I was inspecting it.
C: For how long?
J (the witness): Three hours.
C: With your eyes shut?
J (the witness): Justice is generally shown with her eyes covered.
C: I put it to you that you have been in that sunbeam every morning since the spring.
J (the witness): Objection!
> J: Slide. Think about it. Think about it honestly. Oh dear.
J (the judge): Overruled.
> J: Slide back. Stare at the empty bench. You expected better of her.
J (the witness): Yes.
C: Nothing further for this witness. I have one question for the bench.
J (the judge): You may not question the bench.
C: Is the bench a shareholder?
! gasp | The public gallery gasps. Judge, you have to do this one yourself | J
J: That is a private matter.
C: Share number forty-one. Bought in April, for cash, in the name of Mrs Bench.
J: It's a common name.
C: She gave her address as "the bench".
J: I bought it as evidence.
C: You had it framed.
J: It was very good paper.
> C: Hat on. Rise, without actually getting up.
C (the lawyer): Your Honour, my client is the victim here. He sold this court exactly what it wanted, at a price it could afford, and it has been lying on the goods ever since.
J: Mr CR.
C: Which one?
J: Both of you. I am ready to give judgment. I find that this sunbeam
! cloud | A cloud goes over, and the sunbeam goes out | C
> both: Look at the place on the floor where it was. Hats off.
J: Where has it gone?
C: That'll be a correction.
J: Bring it back.
C: Sunbeams can go down as well as up. It says so on the certificate. It's in the border.
J: That's a pattern of leaves.
C: It's very small writing.
J: A hundred people put their savings into that floor.
C: I know. They're outside, shouting. I've offered to buy them out. A penny each. Out of kindness.
J: And they are selling?
C: Would you want one? It's ten per cent of some shade.
> C: Hold out a paw to the camera. Be gentle about it.
C: I could do yours. No questions asked. A penny, Mrs Bench.
> J: Take out your certificate. Look at it. It really is very good paper.
J: How many have you bought back?
C: Ninety-nine.
J: So if I sold you mine, you would own all of it.
C: I'd own all of nothing, Your Honour. I'm a sentimental cat.
J: And when the cloud passes?
C: What cloud?
> C: You said that too quickly. Look at anything except the window.
J: Mr CR. When did you hear that there would be a cloud at twenty to eleven?
C: I may have glanced at a forecast.
J: When?
C: Monday.
J: And when did you ask for this hearing to be moved to this morning?
C: Monday.
J: That is the most disgraceful thing I have heard in this court, and I've had you in it since breakfast.
! sunback | The cloud passes, and the sunbeam comes back. Judge, this one is yours. Enjoy it | J
J: Judgment. You sold what you did not own, ten times over, and bought it back by frightening people. They will have their money returned, every penny, by lunch. But I find, with regret, that the certificates are in order. Ninety-nine shares. The sunbeam is yours.
C: I win?
J: You do.
C: I win!
> C: Hat on. Congratulate yourself. Hat off. Thank yourself. Shake hands on it.
J: Which brings me to the fine.
C: What fine?
J: For contempt.
C: I haven't got any money. You've just made me give it all back. All I've got is
> C: Stop. Look at the floor. Understand.
J: What have you got, Mr CR?
C: You wouldn't.
J: The fine is one sunbeam.
! gavel | The gavel. CR, this one is yours too, and you may not keep her waiting | C
C: I shall appeal.
J: To whom?
C: Well, who's above you?
J: At this time of the morning? Only the sun.
> J: Leave the bench. Sink slowly down in your chair until only your eyes are in the picture. You are in the sunbeam. Shut them.
J: Court is in session.
C: Your Honour?
> C: Wait. Look at all that room she isn't using.
C: Your Honour, is there space for
J (without opening her eyes): Overruled.
` },

{ id: 'ballast', title: 'Ballast', mood: 'An adventure with two endings', art: 'balloon',
  line: 'Two people, one balloon, no sand left. Near the end Pell has to choose, and Rook won’t know until it is done.',
  parts: { P: { name: 'Professor Pell', is: 'Has been higher than anyone alive, and would like to be believed.', wear: ['A scarf, wound round at least three times', 'Goggles, or sunglasses, or swimming goggles', 'Gloves that don’t match'] },
           R: { name: 'Rook', is: 'The assistant. Answered an advertisement.', wear: ['A woolly hat', 'A rope, or a dressing gown cord, over one shoulder', 'Two coats'] } },
  props: 'Five soft things each to throw. A box with a lid. A clock-sized thing. A scarf or pillowcase each. One goes inside the box, and only Rook knows that.',
  text: `
@ balloon day
> both: You are in a balloon. Sway, slowly, and together. Whoever stops first is seasick.
! wind | Wind, and the rope complaining | R
P: Height?
R: Dropping.
P: I asked for a number, Mr Rook.
R: It's going too fast to read you one.
P: Then we throw something out. Sand.
R: That was the last of it at breakfast.
P: Lunch, then.
R: We threw lunch at two.
P: All of it?
R: You said the ham was sentimental.
P: Blankets!
> both: Throw something soft right out of the picture, as though it costs you nothing. Listen for the splash.
! splash | A long way down, a splash | P
P: How far is the coast?
R: An hour. At this rate.
P: And the sea?
R: Twenty minutes.
P: Boots.
R: They're good boots.
P: They are heavy boots. That's what was good about them.
> both: Boots. A slipper is a boot. A real boot is also a boot, but mind the lamp.
P: There. Better.
R: Is it?
P: No. I was being encouraging.
R: Professor, can I ask you something? That advertisement. "Experienced assistant wanted for ascent." How many answered?
P: There was considerable interest.
R: How many?
P: You were very prompt.
R: And did you ever wonder why it was only me?
P: I assumed the others were cowards.
R: I thought it said, for a tent.
> P: Stop swaying. Keep your face completely calm. Resume swaying.
P: A tent.
R: It was small print. I thought it was camping.
P: You have been in this basket three days. You've read the instruments. You have held my ankles.
R: I didn't like to say.
P: And you've never been up before?
R: I don't stand on chairs, Professor.
! creak | The basket drops. So do both of you, six inches, all at once | P
@ balloon dusk
R: Eight hundred feet.
P: What is there left?
R: You. Me. That, and that.
> P: Put your hand on the clock-sized thing. It is the most valuable object in your life.
P: This is the barograph. It has written down every foot of the way. Thirty-one thousand of them, Mr Rook. Nobody has ever been so high. And that needle is the only witness. Without it I'm a person who went up, and came down again.
R: I was there.
P: You thought it was a tent.
R: That's fair.
P: And that is your box. You've sat on it for three days, and you won't discuss it. What's in it?
R: It's personal.
P: How heavy is it?
R: About the same as yours.
P: Mr Rook, I have thrown away my blankets, my boots and a sentimental ham. What is in the box?
R: I'd rather you didn't ask me.
P: I have asked you.
R: Then I'd rather you threw it without knowing, or left it without knowing. I won't stop you. But I won't tell you, either.
P: Why ever not?
R: Because then it'd be a sum.
P: Everything is a sum.
R: I know you think so.
> R: Take your hands off the box. Push it to the edge of your picture. Look at the horizon, and not at Pell.
! gull | One gull. It sounds amused | P
R: Five hundred.
P: One of them gets us to the sand.
R: Looks like it.
P: It would be perfectly reasonable to throw yours. I could give you eleven reasons.
R: I expect they're good ones.
P (not to Rook): Thirty-one thousand feet.
? P | It's your decision, and it is real. Say nothing. Choose, and the play goes that way. | own: Throw the barograph | box: Throw the box

# own
@ balloon gold
> P: Pick up the barograph. Say goodbye to it with your face only. Throw it.
! splash | The splash. It takes its time | R
R: That was yours.
P: I know whose it was.
R: You had eleven reasons.
P: I went through them. They were all the same one.
R: We're going up.
P: We're going along. It's better. Now, I think I've paid to see it. What is in the box?
> R: Open the box. Pull out one corner of something white.
P: Is that a parachute?
R: It is.
P: How many?
R: One.
P: How long have you known that we had a parachute?
R: Since the first morning. It was under the seat. There's a label on it. "In case."
P: You let me throw the ham.
R: There's one of it, Professor, and there's two of us. I thought, if I say so, somebody has to be polite. I'd say, you have it. You'd say, no, you. I could see us going on like that till we hit the water. And then I thought, what if you didn't? What if you just said thank you?
P: I see.
R: And you'd have been right. I just didn't want to hear it.
> P: You could be kind here. Be honest instead. It takes a second longer.
P: I would have said thank you.
R: I know.
P: An hour ago. I'd have said it quite warmly.
R: I know you would.
> both: Look at each other. Three days in a basket, and this is the first time.
P: Give me that corner.
R: What for?
P: It's silk, it's thirty feet across, there is a wind behind us, and I am extremely clever. That isn't a parachute, Mr Rook. It's a sail.
> both: Hold a corner of your cloth up to the side of your picture, as if it were one sail between you. Now lean.
! wind | The wind gets into it | R
R: Sand! I can see sand!
P: Mr Rook. How high did we go?
R: Thirty-one thousand feet.
P: Who says so?
R: I do.
P: And what are you?
> R: Think about it. Three days. The ankles. Stand up straighter than you have all evening, sitting down.
R: Experienced.
=> end

# box
@ balloon dusk
> P: Pick up the box. It's lighter than you expected. Throw it before you can think about that.
R: Ah.
> both: Watch it go. It takes much longer than it should. Your eyes follow it down, and then, slowly, sideways.
P: It's opening.
R: Yes.
P: Mr Rook, it's rather beautiful. It's like a flower. What is it?
R: It's a parachute.
P: It's going down very gently.
R: They do.
P: With nobody on it.
R: No.
P: Was there only one?
R: There was only one.
P: And you sat on it for three days.
R: I was trying to think how to offer it. I thought, I'll wait until you're frightened, and then you'll take it. But you never were. I kept checking.
P: I was frightened the entire time. I was being encouraging.
R: Oh.
P: You ought to have said.
R: You ought to have looked it.
> both: Nobody has anything to add. Sway.
P: Well. I have this. They'll find this. Thirty-one thousand feet, in ink.
> P: Open the barograph. Look at the paper. Turn it the other way up. Look again.
R: What does it say?
P: It says nine thousand.
R: And after that?
P: After that it says nothing. The pen ran dry.
> both: Don't laugh. It is extremely serious. See how long you can manage it.
R: I can see a horse.
P: I believe people do. Towards the end.
R: It's standing in the sea. It's only up to its knees.
P: That's impossible. We're miles out.
R: There's a man with it. He's waving. He's got your blanket.
P: How deep is the sea, Mr Rook?
R: I'd say about up to a horse's knees.
> both: Bump. Once, hard. Then sit perfectly still. You are in a balloon, in eighteen inches of water.
! splash | A small one | R
P: How long have we been over this?
R: Since about the boots.
P: We needn't have thrown anything.
R: No.
P: Not the ham.
R: No.
P: They'll ask us how high we went.
R: Thirty-one thousand feet. I read it out to you. I was there.
P: They'll ask if there was a parachute.
R: I'll say, what parachute?
P: That's very decent of you, Mr Rook.
R: You'd do the same for me.
> P: You could say yes. It would be easy, and Rook would believe you.
P: No. I wouldn't have.
> R: Nod. You knew. It's all right.
P: But ask me again on Thursday.
=> end
` },
];
