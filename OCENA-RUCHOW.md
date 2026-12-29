# Ocena ruchów w Lichess: kod referencyjny

Źródło: lichess-org/lila i lichess-org/scalachess, stan 21.12.2026. Licencje copyleft: używać jako odniesienia. Skala winningChances: -1..1.

## eval.scala

```scala
package chess
package eval

import scalalib.model.Percent

enum Score:
  case Cp(c: Eval.Cp)
  case Mate(m: Eval.Mate) // Mate(0) is a loss
  case MateGiven // Win

  inline def fold[A](cp: Eval.Cp => A, mate: Eval.Mate => A, mateGiven: => A): A = this match
    case Cp(c) => cp(c)
    case Mate(m) => mate(m)
    case MateGiven => mateGiven

  inline def cp: Option[Eval.Cp] = fold(Some(_), _ => None, None)
  inline def mate: Option[Eval.Mate] = fold(_ => None, Some(_), None)

  inline def isMateFound = fold(_ => false, _ => true, true)
  inline def isGameOver = fold(_ => false, _.value == 0, true)

  def invert: Score = this match
    case Cp(c) => Cp(c.invert)
    case Score.mated => MateGiven
    case Mate(m) => Mate(Eval.Mate(-m.value))
    case MateGiven => Score.mated
  inline def invertIf(cond: Boolean): Score = if cond then invert else this

object Score:
  val mated = Mate(Eval.Mate(0))
  def cp(cp: Int): Score = Cp(Eval.Cp(cp))
  def mate(mate: Int): Score = Mate(Eval.Mate(mate))

opaque type WhiteScore = Score
object WhiteScore:
  def apply(score: Score, turn: Color): WhiteScore = score.invertIf(turn.black)
  inline def fromWhite(score: Score): WhiteScore = score

  extension (score: WhiteScore)
    def pov(turn: Color): Score = score.invertIf(turn.black)
    inline def white: Score = score

    inline def isMateFound: Boolean = score.isMateFound
    inline def isGameOver: Boolean = score.isGameOver

    // Mate value from the point of view of white, where Some(0) means the
    // player to move is mated (the only possible meaning in standard chess,
    // but not in variants).
    def exportMate(turn: Color): Option[Int] = score.pov(turn) match
      case Score.mated => Some(0)
      case Score.MateGiven => None
      case _ => score.mate.map(_.moves)

object Eval:
  opaque type Cp = Int
  object Cp extends OpaqueInt[Cp]:
    val CEILING = Cp(1000)
    inline def ceilingWithSignum(signum: Int) = CEILING.invertIf(signum < 0)

    extension (cp: Cp)
      inline def centipawns = cp.value

      inline def pawns: Float = cp.value / 100f
      inline def showPawns: String = "%.2f".format(pawns)

      inline def ceiled: Cp =
        if cp.value > Cp.CEILING then Cp.CEILING
        else if cp.value < -Cp.CEILING then -Cp.CEILING
        else cp

      inline def invert: Cp = Cp(-cp.value)
      inline def invertIf(cond: Boolean): Cp = if cond then invert else cp

      def signum: Int = Math.signum(cp.value.toFloat).toInt

  end Cp

  opaque type Mate = Int
  object Mate extends OpaqueInt[Mate]:
    extension (mate: Mate)
      inline def moves: Int = mate.value

      inline def positive = mate.value > 0
      inline def negative = mate.value < 0

// How likely one is to win a position, based on subjective Stockfish centipawns
opaque type WinPercent = Double
object WinPercent extends OpaqueDouble[WinPercent]:

  // given lila.db.NoDbHandler[WinPercent] with {}
  given Percent[WinPercent] = Percent.of(WinPercent)

  extension (a: WinPercent) def toInt = Percent.toInt(a)

  def fromScore(score: Score): WinPercent =
    score.fold(fromCentiPawns, fromMate, fromCentiPawns(Eval.Cp.CEILING))

  def fromMate(mate: Eval.Mate) = fromCentiPawns(Eval.Cp.CEILING.invertIf(!mate.positive))

  // [0, 100]
  def fromCentiPawns(cp: Eval.Cp) = WinPercent:
    50 + 50 * winningChances(cp.ceiled)

  inline def fromPercent(int: Int) = WinPercent(int.toDouble)

  // [-1, +1]
  def winningChances(cp: Eval.Cp) = {
    val MULTIPLIER = -0.00368208 // https://github.com/lichess-org/lila/pull/11148
    2 / (1 + Math.exp(MULTIPLIER * cp.value)) - 1
  }.atLeast(-1).atMost(+1)
```

## Advice.scala

```scala
package lila.tree

import chess.eval.*
import chess.format.pgn.{ Comment, Glyph }

sealed trait Advice:
  val judgment: Advice.Judgement
  val info: Info
  val prev: Info

  export info.{ ply, prevPly, prevMoveNumber, color, cp, mate }

  def makeComment(withEval: Boolean): Comment = Comment:
    withEval.so(evalComment.so(c => s"($c) ")) +
      (this.match
        case MateAdvice(seq, _, _, _) => seq.desc
        case CpAdvice(judgment, _, _) => judgment.toString) + "." +
      info.variation.headOption.so: move =>
        s" $move was best."

  def evalComment: Option[String] =
    List(prev.evalComment, info.evalComment).flatten.mkString(" → ").nonEmptyOption

object Advice:

  enum Judgement(val glyph: Glyph, val name: String):
    case Inaccuracy extends Judgement(Glyph.MoveAssessment.dubious, "Inaccuracy")
    case Mistake extends Judgement(Glyph.MoveAssessment.mistake, "Mistake")
    case Blunder extends Judgement(Glyph.MoveAssessment.blunder, "Blunder")
    override def toString = name
    def isMistakeOrBlunder = this == Judgement.Mistake || this == Judgement.Blunder
  object Judgement:
    val all = values.toList

  def apply(prev: Info, info: Info): Option[Advice] = CpAdvice(prev, info).orElse(MateAdvice(prev, info))

private[tree] case class CpAdvice(
    judgment: Advice.Judgement,
    info: Info,
    prev: Info
) extends Advice

private[tree] object CpAdvice:

  private val winningChanceJudgements = List(
    .3 -> Advice.Judgement.Blunder,
    .2 -> Advice.Judgement.Mistake,
    .1 -> Advice.Judgement.Inaccuracy
  )

  def apply(prev: Info, info: Info): Option[CpAdvice] =
    for
      cp <- prev.cp
      infoCp <- info.cp
      prevWinningChances = WinPercent.winningChances(cp)
      currentWinningChances = WinPercent.winningChances(infoCp)
      delta = (currentWinningChances - prevWinningChances).pipe(d => info.color.fold(-d, d))
      judgement <- winningChanceJudgements.find((d, _) => d <= delta)._2F
    yield CpAdvice(judgement, info, prev)

sealed abstract private[tree] class MateSequence(val desc: String)
private[tree] case object MateCreated
    extends MateSequence(
      desc = "Checkmate is now unavoidable"
    )
private[tree] case object MateDelayed
    extends MateSequence(
      desc = "Not the best checkmate sequence"
    )
private[tree] case object MateLost
    extends MateSequence(
      desc = "Lost forced checkmate sequence"
    )

private[tree] object MateSequence:
  def apply(prev: Score, next: Score): Option[MateSequence] =
    (prev, next).some.collect:
      case (Score.Cp(_), Score.Mate(n)) if n.negative => MateCreated
      case (Score.Cp(_), Score.mated) => MateCreated
      case (Score.Mate(p), Score.Cp(_)) if p.positive => MateLost
      case (Score.Mate(p), Score.Mate(n)) if p.positive && n.negative => MateLost
      case (Score.Mate(p), Score.mated) if p.positive => MateLost
private[tree] case class MateAdvice(
    sequence: MateSequence,
    judgment: Advice.Judgement,
    info: Info,
    prev: Info
) extends Advice

private[tree] object MateAdvice:

  def apply(prev: Info, info: Info): Option[MateAdvice] =
    for
      prevPovScore <- prev.eval.pov(info.color)
      povScore <- info.eval.pov(info.color)
      prevPovCpOrZero = prevPovScore.cp.so(_.centipawns)
      povCpOrZero = povScore.cp.so(_.centipawns)
      sequence <- MateSequence(prevPovScore, povScore)
      judgement <- sequence match
        case MateCreated if prevPovCpOrZero < -999 => Some(Advice.Judgement.Inaccuracy)
        case MateCreated if prevPovCpOrZero < -700 => Some(Advice.Judgement.Mistake)
        case MateCreated => Some(Advice.Judgement.Blunder)
        case MateLost if povCpOrZero > 999 => Some(Advice.Judgement.Inaccuracy)
        case MateLost if povCpOrZero > 700 => Some(Advice.Judgement.Mistake)
        case MateLost => Some(Advice.Judgement.Blunder)
        case MateDelayed => None
    yield MateAdvice(sequence, judgement, info, prev)
```

## AccuracyPercent.scala

```scala
package lila.analyse

import chess.eval.Eval.Cp
import chess.eval.WinPercent
import chess.{ ByColor, Color, Division, Ply }
import scalalib.Maths
import scalalib.model.Percent

import lila.core.game.SideAndStart
import lila.tree.{ Analysis, Eval }

// Quality of a move, based on previous and next WinPercent
opaque type AccuracyPercent = Double
object AccuracyPercent extends OpaqueDouble[AccuracyPercent]:

  given lila.db.NoDbHandler[AccuracyPercent] with {}
  given Percent[AccuracyPercent] = Percent.of(AccuracyPercent)

  extension (a: AccuracyPercent)
    inline def +(inline d: Double) = apply(a.value + d)
    inline def *(inline weight: Double) = apply(a.value * weight)
    inline def mean(inline other: AccuracyPercent) = apply((a.value + other.value) / 2)
    inline def toInt = Percent.toInt(a)

  inline def fromPercent(int: Int) = AccuracyPercent(int.toDouble)

  val perfect = fromPercent(100)

  /*
from scipy.optimize import curve_fit
import numpy as np

def model_func(x, a, k, b):
    return a * np.exp(-k*x) + b

# sample data
xs      = np.array([    0,  5, 10, 20, 40, 60,    80, 90, 100])
ys      = np.array([  100, 75, 60, 42, 20,  5,     0,  0,   0])
sigma   = np.array([0.005,  1,  1,  1,  1,  1, 0.005,  1,   1]) # error stdev

opt, pcov = curve_fit(model_func, xs, ys, None, sigma)
a, k, b = opt
print(f"{a} * exp(-{k} * x) + {b}")
for x in xs:
    print(f"f({x}) = {model_func(x, a, k, b)}");
   */
  def fromWinPercents(before: WinPercent, after: WinPercent): AccuracyPercent = AccuracyPercent:
    if after.value >= before.value then 100d
    else
      {
        val winDiff = before.value - after.value
        val raw = 103.1668100711649 * Math.exp(-0.04354415386753951 * winDiff) + -3.166924740191411
        raw + 1 // uncertainty bonus (due to imperfect analysis)
      }.atMost(100).atLeast(0)

  def fromEvalsAndPov(pov: SideAndStart, evals: List[Eval]): List[AccuracyPercent] =
    val alignedEvals =
      if pov.color == pov.startColor
      then evals
      else evals.drop(1)
    alignedEvals
      .map(_.pov(pov.color))
      .grouped(2)
      .collect:
        case List(e1, e2) =>
          for
            before <- e1.map(WinPercent.fromScore)
            after <- e2.map(WinPercent.fromScore)
          yield AccuracyPercent.fromWinPercents(before, after)
      .flatten
      .toList

  def fromAnalysisAndPov(pov: SideAndStart, analysis: Analysis): List[AccuracyPercent] =
    fromEvalsAndPov(pov, analysis.infosWithInitial.map(_.eval))

  def gameAccuracy(startColor: Color, analysis: Analysis): Option[ByColor[AccuracyPercent]] =
    gameAccuracy(startColor, analysis.infosWithInitial.map(_.eval.forceAsCp))

  // a mean of volatility-weighted mean and harmonic mean
  def gameAccuracy(startColor: Color, cps: List[Option[Cp]]): Option[ByColor[AccuracyPercent]] =
    val allWinPercents = cps.map(_.map(WinPercent.fromCentiPawns))
    val windowSize = ((cps.size - 1) / 10).squeeze(2, 8)

    val windows = List.fill(windowSize.atMost(allWinPercents.size) - 2)(allWinPercents.take(windowSize))
      ::: allWinPercents.sliding(windowSize).toList
    val weights = windows.map:
      _.sequence.map(wp => Maths.standardDeviation(WinPercent.raw(wp)).so(_.squeeze(0.5, 12)))
    val weightedAccuracies: Iterable[(Option[PairOf[AccuracyPercent]], Color)] = allWinPercents
      .sliding(2)
      .zip(weights)
      .zipWithIndex
      .collect { case ((List(prev, next), weight), i) =>
        val color = Color.fromWhite((i % 2 == 0) == startColor.white)
        val weighted = for
          p <- prev
          n <- next
          w <- weight
          accuracy = AccuracyPercent.fromWinPercents(color.fold(p, n), color.fold(n, p))
        yield (accuracy, w)
        (weighted, color)
      }
      .to(Iterable)

    def colorAccuracy(color: Color) = for
      weighted <- Maths.weightedMean:
        weightedAccuracies.collect:
          case (Some(weightedAccuracy), c) if c == color => weightedAccuracy
      harmonic <- Maths.harmonicMean:
        weightedAccuracies.collect:
          case (Some((accuracy, _)), c) if c == color => accuracy
    yield AccuracyPercent((weighted + harmonic) / 2)

    ByColor(colorAccuracy)

  // Accuracy of each color within each game phase, reusing gameAccuracy on the phase's moves.
  def phaseAccuracies(div: Division, analysis: Analysis): ByColor[Map[GamePhase, AccuracyPercent]] =
    div.middle.so: middlePly =>
      def phaseOf(ply: Ply): GamePhase =
        if ply < middlePly then "opening" else if div.end.exists(_ <= ply) then "endgame" else "middlegame"

      val byPhase: List[(GamePhase, ByColor[AccuracyPercent])] = for
        phase <- phaseNames
        slice = analysis.infosWithInitial.filter(i => phaseOf(i.ply) == phase || phaseOf(i.ply + 1) == phase)
        accuracy <- slice.headOption.so: before =>
          gameAccuracy(before.ply.turn, slice.map(_.eval.forceAsCp))
      yield phase -> accuracy

      ByColor[Map[GamePhase, AccuracyPercent]]: color =>
        byPhase.map((phase, acc) => phase -> acc(color)).toMap
```

## winningChances.ts

```ts
// no side effects allowed due to re-export by index.ts

import type { WinningChances } from './types';

const toPov = (color: Color, diff: number): number => (color === 'white' ? diff : -diff);

/**
 * https://github.com/lichess-org/lila/pull/11148
 */
const rawWinningChances = (cp: number): WinningChances => {
  const MULTIPLIER = -0.00368208; // https://github.com/lichess-org/lila/pull/11148
  return 2 / (1 + Math.exp(MULTIPLIER * cp)) - 1;
};

export const cpWinningChances = (cp: number): WinningChances =>
  rawWinningChances(Math.min(Math.max(-1000, cp), 1000));

const mateWinningChances = (mate: number): WinningChances => {
  const cp = (21 - Math.min(10, Math.abs(mate))) * 100;
  const signed = cp * (mate > 0 ? 1 : -1);
  return rawWinningChances(signed);
};

export const evalWinningChances = (ev: EvalScore): WinningChances =>
  typeof ev.mate !== 'undefined' ? mateWinningChances(ev.mate) : cpWinningChances(ev.cp!);

// winning chances for a color
// 1  infinitely winning
// -1 infinitely losing
export const povChances = (color: Color, ev: EvalScore): WinningChances =>
  toPov(color, evalWinningChances(ev));

// computes the difference, in winning chances, between two evaluations
// 1  = e1 is infinitely better than e2
// -1 = e1 is infinitely worse  than e2
export const povDiff = (color: Color, e1: EvalScore, e2: EvalScore): number =>
  (povChances(color, e1) - povChances(color, e2)) / 2;

// used to check if two evaluations are similar enough
// to report puzzles as faulty
//
// stricter than lichess-puzzler v49 check
// to avoid false positives and only report really faulty puzzles
export const areSimilarEvals = (pov: Color, bestEval: EvalScore, secondBestEval: EvalScore): boolean => {
  return povDiff(pov, bestEval, secondBestEval) < 0.14;
};

// used to report puzzles as faulty
export const hasMultipleSolutions = (
  color: Color,
  bestEval: EvalScore,
  secondBestEval: EvalScore,
): boolean => {
  return (
    // if secondbest eval equivalent of cp is >= 200
    povChances(color, secondBestEval) >= 0.3524 || areSimilarEvals(color, bestEval, secondBestEval)
  );
};
```
